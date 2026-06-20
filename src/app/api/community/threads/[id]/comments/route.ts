import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown } from "@/lib/community/markdown";
import { notifyMention, notifyNewComment } from "@/lib/community/notifications";
import type { CreateCommentRequest, CreateCommentResponse } from "@/lib/community/types";
/**
 * POST /api/community/threads/[id]/comments — reageer op thread of top-level-comment.
 *
 * Rate-limits: 20/dag (trust 0), 50/dag (trust 1), 100/dag (trust 2+) —
 * per §8.5. Per-user bucket.
 *
 * Edge cases:
 *   - Thread soft-deleted → 410 E_FORUM_THREAD_DELETED (§4.4)
 *   - Thread locked → 409 E_THREAD_LOCKED
 *   - parentCommentId moet een top-level-comment zijn (geen deeper nesting)
 *   - @mention extraction + insert forum_mentions
 *   - notify thread-author + parent-comment-author + mentioned users
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const COMMENT_LIMITS: Record<0 | 1 | 2 | 3, number> = {
	0: 20,
	1: 50,
	2: 100,
	3: 100,
};

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const { id } = await params;
		const threadId = Number(id);
		if (!Number.isFinite(threadId)) {
			throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		}
		const body = await parseJson<CreateCommentRequest>(request);

		if (body.websiteUrl && body.websiteUrl.length > 0) {
			throw new CommunityError("E_HONEYPOT_TRIGGERED");
		}

		const rawBody = (body.body ?? "").trim();
		if (rawBody.length < 2) throw new CommunityError("E_BODY_TOO_SHORT");
		if (rawBody.length > 10000) throw new CommunityError("E_BODY_TOO_LONG");

		// Load thread state.
		const thread = sqlite
			.prepare(
				"SELECT id, status, is_locked, deleted_at, author_id, title FROM forum_threads WHERE id = ?",
			)
			.get(threadId) as
			| {
					id: number;
					status: string;
					is_locked: number;
					deleted_at: number | null;
					author_id: number;
					title: string;
			  }
			| undefined;
		if (!thread) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
		if (thread.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");
		if (thread.is_locked === 1) throw new CommunityError("E_THREAD_LOCKED");
		if (thread.status === "hidden") throw new CommunityError("E_CONTENT_HIDDEN_BY_MOD");

		// Validate parent-comment: must exist, belong to this thread, be top-level.
		let parentId: number | null = null;
		if (body.parentCommentId !== undefined && body.parentCommentId !== null) {
			const parent = sqlite
				.prepare(
					"SELECT id, thread_id, parent_comment_id FROM forum_comments WHERE id = ? AND deleted_at IS NULL",
				)
				.get(body.parentCommentId) as
				| { id: number; thread_id: number; parent_comment_id: number | null }
				| undefined;
			if (!parent || parent.thread_id !== threadId) {
				throw new CommunityError("E_COMMENT_NOT_FOUND");
			}
			validateField(
				parent.parent_comment_id === null,
				"parentCommentId",
				"Reageren kan maar 1 niveau diep",
			);
			parentId = parent.id;
		}

		// Rate-limit.
		applyRateLimit({
			key: `comment_post:${user.id}`,
			limit: COMMENT_LIMITS[user.trustLevel],
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		const rendered = renderBodyMarkdown(rawBody);
		const now = Math.floor(Date.now() / 1000);

		const commentId = sqlite.transaction((): number => {
			const res = sqlite
				.prepare(
					`INSERT INTO forum_comments
					 (thread_id, author_id, parent_comment_id, body, body_html, status,
					  is_anonymous, reaction_count, report_count, created_at)
					 VALUES (?, ?, ?, ?, ?, 'published', ?, 0, 0, ?)`,
				)
				.run(
					threadId,
					user.id,
					parentId,
					rawBody,
					rendered.html,
					body.isAnonymous === true ? 1 : 0,
					now,
				);
			const newId = Number(res.lastInsertRowid);

			// Bump thread counters + category last-activity.
			sqlite
				.prepare(
					"UPDATE forum_threads SET comment_count = comment_count + 1, last_activity_at = ? WHERE id = ?",
				)
				.run(now, threadId);
			sqlite
				.prepare(
					`UPDATE forum_categories SET last_activity_at = ?
					   WHERE id = (SELECT category_id FROM forum_threads WHERE id = ?)`,
				)
				.run(now, threadId);

			// Resolve mentions.
			if (rendered.mentions.length > 0) {
				const placeholders = rendered.mentions.map(() => "?").join(",");
				const users = sqlite
					.prepare(
						`SELECT id FROM profile_users
						  WHERE status='active' AND lower(name) IN (${placeholders})`,
					)
					.all(...rendered.mentions) as Array<{ id: number }>;
				const ins = sqlite.prepare(
					"INSERT OR IGNORE INTO forum_mentions (source_type, source_id, mentioned_user_id, created_at) VALUES ('comment', ?, ?, ?)",
				);
				for (const u of users) ins.run(newId, u.id, now);
			}

			return newId;
		})();

		// Post-commit: notifications.
		notifyNewComment(commentId).catch(() => {});
		if (rendered.mentions.length > 0) {
			const placeholders = rendered.mentions.map(() => "?").join(",");
			const users = sqlite
				.prepare(
					`SELECT id FROM profile_users WHERE status='active' AND lower(name) IN (${placeholders})`,
				)
				.all(...rendered.mentions) as Array<{ id: number }>;
			for (const u of users) notifyMention(commentId, u.id).catch(() => {});
		}

		const response: CreateCommentResponse = {
			ok: true,
			commentId,
			status: "published",
			parentCommentId: parentId,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}
