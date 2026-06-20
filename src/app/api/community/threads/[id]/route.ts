import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown } from "@/lib/community/markdown";
import type {
	DeleteThreadResponse,
	ForumComment,
	ForumCommentTree,
	ForumThread,
	ReactionEmoji,
	ThreadDetailResponse,
	UpdateThreadRequest,
	UpdateThreadResponse,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
/**
 * GET    /api/community/threads/[id]   — thread detail + first page of comments
 * PATCH  /api/community/threads/[id]   — edit (author 15-min or moderator)
 * DELETE /api/community/threads/[id]   — soft-delete (author 15-min or moderator)
 *
 * Comments are returned as a 1-level-deep tree: top-level comment + replies.
 * Pagination applies to top-level comments only.
 *
 * Dynamic — response bevat per-user velden (canEdit, myReactions, subscription).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const COMMENTS_PER_PAGE = 50;
const EDIT_WINDOW_SECONDS = 15 * 60;

type ThreadRow = {
	id: number;
	slug: string;
	category_id: number;
	title: string;
	body: string;
	body_html: string;
	status: ForumThread["status"];
	is_pinned: number;
	is_locked: number;
	is_anonymous: number;
	country: "nl" | "be" | null;
	view_count: number;
	comment_count: number;
	reaction_count: number;
	last_activity_at: number;
	created_at: number;
	updated_at: number;
	deleted_at: number | null;
	author_id: number;
	author_name: string;
	category_slug: string;
	category_name: string;
};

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
	author_name: string;
};

async function fetchThreadBase(id: number): Promise<ThreadRow | undefined> {
	return sqlite
		.prepare(
			`SELECT t.*, u.name AS author_name,
			        c.slug AS category_slug, c.name AS category_name
			   FROM forum_threads t
			   JOIN profile_users u ON u.id = t.author_id
			   JOIN forum_categories c ON c.id = t.category_id
			  WHERE t.id = ?`,
		)
		.get(id) as ThreadRow | undefined;
}

function toThread(row: ThreadRow): ForumThread {
	return {
		id: row.id,
		slug: row.slug,
		categoryId: row.category_id,
		categorySlug: row.category_slug,
		categoryName: row.category_name,
		title: row.title,
		excerpt: row.body.slice(0, 300),
		status: row.status,
		isPinned: row.is_pinned === 1,
		isLocked: row.is_locked === 1,
		country: row.country,
		authorName: row.is_anonymous === 1 ? "Anoniem lid" : row.author_name,
		authorSlug: null,
		authorLogoUrl: null,
		viewCount: row.view_count,
		commentCount: row.comment_count,
		reactionCount: row.reaction_count,
		lastActivityAt: row.last_activity_at,
		createdAt: row.created_at,
		body: row.body,
		bodyHtml: row.body_html,
		reactionCounts: countReactions("thread", row.id),
		updatedAt: row.updated_at,
		deletedAt: row.deleted_at,
	};
}

function countReactions(
	targetType: "thread" | "comment",
	targetId: number,
): Partial<Record<ReactionEmoji, number>> {
	const table = targetType === "thread" ? "forum_thread_reactions" : "forum_comment_reactions";
	const keyCol = targetType === "thread" ? "thread_id" : "comment_id";
	const rows = sqlite
		.prepare(`SELECT emoji, COUNT(*) as c FROM ${table} WHERE ${keyCol} = ? GROUP BY emoji`)
		.all(targetId) as Array<{ emoji: ReactionEmoji; c: number }>;
	const out: Partial<Record<ReactionEmoji, number>> = {};
	for (const r of rows) out[r.emoji] = r.c;
	return out;
}

function toComment(row: CommentRow): ForumComment {
	return {
		id: row.id,
		threadId: row.thread_id,
		authorId: row.author_id,
		parentCommentId: row.parent_comment_id,
		authorName: row.is_anonymous === 1 ? "Anoniem lid" : row.author_name,
		authorSlug: null,
		authorLogoUrl: null,
		body: row.body,
		bodyHtml: row.body_html,
		status: row.status,
		isAnonymous: row.is_anonymous === 1,
		reactionCount: row.reaction_count,
		reactionCounts: countReactions("comment", row.id),
		createdAt: row.created_at,
		editedAt: row.edited_at,
		deletedAt: row.deleted_at,
	};
}

// --- GET ---------------------------------------------------------------

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
	try {
		await assertCommunityEnabled();
		const { id } = await params;
		const threadId = Number(id);
		if (!Number.isFinite(threadId)) {
			throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		}
		const url = new URL(request.url);
		const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));

		const row = await fetchThreadBase(threadId);
		if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");
		if (row.status === "hidden") throw new CommunityError("E_CONTENT_HIDDEN_BY_MOD");

		const thread = toThread(row);

		// Comments — top-level only for pagination, then their replies.
		const topLevel = sqlite
			.prepare(
				`SELECT c.*, u.name AS author_name
				   FROM forum_comments c
				   JOIN profile_users u ON u.id = c.author_id
				  WHERE c.thread_id = ? AND c.parent_comment_id IS NULL
				    AND c.deleted_at IS NULL
				    AND c.status IN ('published','edited')
				  ORDER BY c.created_at ASC
				  LIMIT ? OFFSET ?`,
			)
			.all(threadId, COMMENTS_PER_PAGE, (page - 1) * COMMENTS_PER_PAGE) as CommentRow[];

		const totalRow = sqlite
			.prepare(
				`SELECT COUNT(*) as n FROM forum_comments
				  WHERE thread_id = ? AND parent_comment_id IS NULL
				    AND deleted_at IS NULL AND status IN ('published','edited')`,
			)
			.get(threadId) as { n: number };

		const commentTrees: ForumCommentTree[] = topLevel.map((c) => {
			const replies = sqlite
				.prepare(
					`SELECT c.*, u.name AS author_name
					   FROM forum_comments c
					   JOIN profile_users u ON u.id = c.author_id
					  WHERE c.parent_comment_id = ? AND c.deleted_at IS NULL
					    AND c.status IN ('published','edited')
					  ORDER BY c.created_at ASC`,
				)
				.all(c.id) as CommentRow[];
			return {
				comment: toComment(c),
				replies: replies.map(toComment),
			};
		});

		// Per-user fields.
		const session = await validateProfileSession();
		let canEdit = false;
		let canLock = false;
		let canDelete = false;
		let subscription: ThreadDetailResponse["subscription"] = null;
		const myReactions: ThreadDetailResponse["myReactions"] = {
			threadReactions: [],
			commentReactions: {},
		};

		if (session) {
			const u = sqlite
				.prepare("SELECT is_moderator FROM profile_users WHERE id = ?")
				.get(session.id) as { is_moderator: number } | undefined;
			const isMod = u?.is_moderator === 1;
			const isAuthor = row.author_id === session.id;
			const now = Math.floor(Date.now() / 1000);
			const withinWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
			canEdit = (isAuthor && withinWindow) || isMod;
			canDelete = (isAuthor && withinWindow) || isMod;
			canLock = isMod;

			const tr = sqlite
				.prepare("SELECT emoji FROM forum_thread_reactions WHERE thread_id = ? AND user_id = ?")
				.all(threadId, session.id) as Array<{ emoji: ReactionEmoji }>;
			myReactions.threadReactions = tr.map((r) => r.emoji);

			if (topLevel.length > 0) {
				const placeholders = topLevel.map(() => "?").join(",");
				const cr = sqlite
					.prepare(
						`SELECT comment_id, emoji FROM forum_comment_reactions
						  WHERE user_id = ? AND comment_id IN (${placeholders})`,
					)
					.all(session.id, ...topLevel.map((c) => c.id)) as Array<{
					comment_id: number;
					emoji: ReactionEmoji;
				}>;
				for (const r of cr) {
					if (!myReactions.commentReactions[r.comment_id]) {
						myReactions.commentReactions[r.comment_id] = [];
					}
					myReactions.commentReactions[r.comment_id].push(r.emoji);
				}
			}

			const sub = sqlite
				.prepare(
					`SELECT notification_level, digest_frequency, muted_until
					   FROM forum_subscriptions
					  WHERE user_id = ? AND target_type='thread' AND target_id = ?`,
				)
				.get(session.id, threadId) as
				| {
						notification_level: ThreadDetailResponse["subscription"] extends infer S
							? S extends { notificationLevel: infer N }
								? N
								: never
							: never;
						digest_frequency: ThreadDetailResponse["subscription"] extends infer S
							? S extends { digestFrequency: infer D }
								? D
								: never
							: never;
						muted_until: number | null;
				  }
				| undefined;
			if (sub) {
				subscription = {
					targetType: "thread",
					targetId: threadId,
					notificationLevel: sub.notification_level,
					digestFrequency: sub.digest_frequency,
					mutedUntil: sub.muted_until,
				};
			}
		}

		const body: ThreadDetailResponse = {
			thread,
			comments: commentTrees,
			pagination: {
				page,
				perPage: COMMENTS_PER_PAGE,
				total: totalRow.n,
				hasMore: page * COMMENTS_PER_PAGE < totalRow.n,
			},
			myReactions,
			canEdit,
			canLock,
			canDelete,
			subscription,
		};
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- PATCH -------------------------------------------------------------

export async function PATCH(request: Request, { params }: { params: Promise<{ id: string }> }) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const { id } = await params;
		const threadId = Number(id);
		if (!Number.isFinite(threadId)) {
			throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		}
		const payload = await parseJson<UpdateThreadRequest>(request);

		const row = await fetchThreadBase(threadId);
		if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");

		const now = Math.floor(Date.now() / 1000);
		const isAuthor = row.author_id === user.id;
		const withinWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
		if (!(isAuthor && withinWindow) && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW", {
				detail: "outside edit window; not a moderator",
			});
		}

		const updates: string[] = [];
		const values: (string | number)[] = [];

		if (payload.title !== undefined) {
			const title = payload.title.trim();
			validateField(title.length >= 6 && title.length <= 160, "title", "Titel 6-160 tekens");
			updates.push("title = ?");
			values.push(title);
		}
		if (payload.body !== undefined) {
			const b = payload.body.trim();
			if (b.length < 20) throw new CommunityError("E_BODY_TOO_SHORT");
			if (b.length > 20000) throw new CommunityError("E_BODY_TOO_LONG");
			const rendered = renderBodyMarkdown(b);
			updates.push("body = ?", "body_html = ?");
			values.push(b, rendered.html);
		}
		if (updates.length === 0) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				detail: "No fields to update",
			});
		}
		updates.push("updated_at = ?");
		values.push(now);

		sqlite
			.prepare(`UPDATE forum_threads SET ${updates.join(", ")} WHERE id = ?`)
			.run(...values, threadId);

		const updatedRow = await fetchThreadBase(threadId);
		if (!updatedRow) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");

		const response: UpdateThreadResponse = {
			ok: true,
			thread: toThread(updatedRow),
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- DELETE ------------------------------------------------------------

export async function DELETE(request: Request, { params }: { params: Promise<{ id: string }> }) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const { id } = await params;
		const threadId = Number(id);
		if (!Number.isFinite(threadId)) {
			throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		}

		const row = await fetchThreadBase(threadId);
		if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");

		const now = Math.floor(Date.now() / 1000);
		const isAuthor = row.author_id === user.id;
		const withinWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
		if (!(isAuthor && withinWindow) && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}

		sqlite
			.prepare("UPDATE forum_threads SET deleted_at = ?, updated_at = ? WHERE id = ?")
			.run(now, now, threadId);

		const response: DeleteThreadResponse = {
			ok: true,
			threadId,
			deletedAt: now,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
