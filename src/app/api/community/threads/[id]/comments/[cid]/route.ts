import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown } from "@/lib/community/markdown";
import type {
	DeleteCommentResponse,
	ForumComment,
	UpdateCommentRequest,
	UpdateCommentResponse,
} from "@/lib/community/types";
/**
 * PATCH  /api/community/threads/[id]/comments/[cid] — edit (author 15-min or mod)
 * DELETE /api/community/threads/[id]/comments/[cid] — soft-delete
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";
const EDIT_WINDOW_SECONDS = 15 * 60;

type CommentRow = {
	id: number;
	thread_id: number;
	author_id: number;
	parent_comment_id: number | null;
	body: string;
	body_html: string;
	status: ForumComment["status"];
	is_anonymous: number;
	reaction_count: number;
	created_at: number;
	edited_at: number | null;
	deleted_at: number | null;
};

function mapComment(row: CommentRow, authorName: string): ForumComment {
	return {
		id: row.id,
		threadId: row.thread_id,
		authorId: row.author_id,
		parentCommentId: row.parent_comment_id,
		authorName: row.is_anonymous === 1 ? "Anoniem lid" : authorName,
		authorSlug: null,
		authorLogoUrl: null,
		body: row.body,
		bodyHtml: row.body_html,
		status: row.status,
		isAnonymous: row.is_anonymous === 1,
		reactionCount: row.reaction_count,
		reactionCounts: {},
		createdAt: row.created_at,
		editedAt: row.edited_at,
		deletedAt: row.deleted_at,
	};
}

export async function PATCH(
	request: Request,
	{ params }: { params: Promise<{ id: string; cid: string }> },
) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const { id, cid } = await params;
		const threadId = Number(id);
		const commentId = Number(cid);
		if (!Number.isFinite(threadId) || !Number.isFinite(commentId)) {
			throw new CommunityError("E_COMMENT_NOT_FOUND");
		}

		const payload = await parseJson<UpdateCommentRequest>(request);
		const body = (payload.body ?? "").trim();
		if (body.length < 2) throw new CommunityError("E_BODY_TOO_SHORT");
		if (body.length > 10000) throw new CommunityError("E_BODY_TOO_LONG");

		const row = sqlite
			.prepare(
				`SELECT c.*, u.name AS author_name
				   FROM forum_comments c JOIN profile_users u ON u.id = c.author_id
				  WHERE c.id = ? AND c.thread_id = ?`,
			)
			.get(commentId, threadId) as (CommentRow & { author_name: string }) | undefined;
		if (!row || row.deleted_at) throw new CommunityError("E_COMMENT_NOT_FOUND");

		const now = Math.floor(Date.now() / 1000);
		const isAuthor = row.author_id === user.id;
		const inWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
		if (!(isAuthor && inWindow) && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW", {
				detail: "outside edit window; not a moderator",
			});
		}

		const rendered = renderBodyMarkdown(body);
		sqlite
			.prepare(
				"UPDATE forum_comments SET body = ?, body_html = ?, edited_at = ?, status = 'edited' WHERE id = ?",
			)
			.run(body, rendered.html, now, commentId);

		const after = sqlite
			.prepare(
				`SELECT c.*, u.name AS author_name
				   FROM forum_comments c JOIN profile_users u ON u.id = c.author_id
				  WHERE c.id = ?`,
			)
			.get(commentId) as (CommentRow & { author_name: string }) | undefined;
		if (!after) throw new CommunityError("E_COMMENT_NOT_FOUND");

		const response: UpdateCommentResponse = {
			ok: true,
			comment: mapComment(after, after.author_name),
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}

export async function DELETE(
	request: Request,
	{ params }: { params: Promise<{ id: string; cid: string }> },
) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const { id, cid } = await params;
		const threadId = Number(id);
		const commentId = Number(cid);
		if (!Number.isFinite(threadId) || !Number.isFinite(commentId)) {
			throw new CommunityError("E_COMMENT_NOT_FOUND");
		}

		const row = sqlite
			.prepare(
				"SELECT id, author_id, created_at, deleted_at, thread_id FROM forum_comments WHERE id = ? AND thread_id = ?",
			)
			.get(commentId, threadId) as
			| {
					id: number;
					author_id: number;
					created_at: number;
					deleted_at: number | null;
					thread_id: number;
			  }
			| undefined;
		if (!row || row.deleted_at) throw new CommunityError("E_COMMENT_NOT_FOUND");

		const now = Math.floor(Date.now() / 1000);
		const isAuthor = row.author_id === user.id;
		const inWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
		if (!(isAuthor && inWindow) && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}

		sqlite
			.prepare("UPDATE forum_comments SET deleted_at = ?, status = 'deleted' WHERE id = ?")
			.run(now, commentId);

		// Decrement thread counter.
		sqlite
			.prepare("UPDATE forum_threads SET comment_count = MAX(0, comment_count - 1) WHERE id = ?")
			.run(threadId);

		const response: DeleteCommentResponse = {
			ok: true,
			commentId,
			deletedAt: now,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
