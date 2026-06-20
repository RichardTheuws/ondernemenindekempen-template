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
import { notifyReaction } from "@/lib/community/notifications";
import type {
	ReactionEmoji,
	ToggleReactionRequest,
	ToggleReactionResponse,
} from "@/lib/community/types";
import { REACTION_EMOJIS } from "@/lib/community/types";
/**
 * POST /api/community/reactions — toggle zakelijke emoji-reactie op een
 * thread of comment (6 emojis, zie REACTION_EMOJIS in types.ts).
 *
 * Toggle-semantics:
 *   - Reactie bestaat nog niet voor (user, target, emoji) → insert, `active=true`.
 *   - Reactie bestaat al → delete, `active=false`.
 *
 * Side-effects bij insert:
 *   - Bump `reaction_count` op target (thread of comment)
 *   - Fire `notifyReaction()` (post-commit, best-effort)
 *
 * Side-effects bij delete:
 *   - Decrement `reaction_count` op target (floored op 0)
 *
 * Rate-limit: 50/uur per user (zit ruim boven natuurlijk gebruik, snijdt af
 * bij scripted abuse). Feature-flag gating + origin-check + auth.
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const RATE_LIMIT_PER_HOUR = 50;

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

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<ToggleReactionRequest>(request);

		// Validation — target-type + emoji via whitelist.
		validateField(
			body.targetType === "thread" || body.targetType === "comment",
			"targetType",
			"Ongeldig target type",
		);
		validateField(
			typeof body.targetId === "number" && body.targetId > 0,
			"targetId",
			"Ongeldige target id",
		);
		if (!REACTION_EMOJIS.includes(body.emoji as ReactionEmoji)) {
			throw new CommunityError("E_INVALID_EMOJI");
		}

		applyRateLimit({
			key: `reaction_toggle:${user.id}`,
			limit: RATE_LIMIT_PER_HOUR,
			windowMs: 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		// Verify target exists + not soft-deleted.
		if (body.targetType === "thread") {
			const row = sqlite
				.prepare("SELECT id, deleted_at, status FROM forum_threads WHERE id = ?")
				.get(body.targetId) as
				| { id: number; deleted_at: number | null; status: string }
				| undefined;
			if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
			if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");
			if (row.status === "hidden") throw new CommunityError("E_CONTENT_HIDDEN_BY_MOD");
		} else {
			const row = sqlite
				.prepare("SELECT id, deleted_at, status FROM forum_comments WHERE id = ?")
				.get(body.targetId) as
				| { id: number; deleted_at: number | null; status: string }
				| undefined;
			if (!row) throw new CommunityError("E_COMMENT_NOT_FOUND");
			if (row.deleted_at) throw new CommunityError("E_COMMENT_NOT_FOUND");
			if (row.status === "hidden") throw new CommunityError("E_CONTENT_HIDDEN_BY_MOD");
		}

		const now = Math.floor(Date.now() / 1000);
		const table =
			body.targetType === "thread" ? "forum_thread_reactions" : "forum_comment_reactions";
		const keyCol = body.targetType === "thread" ? "thread_id" : "comment_id";
		const targetTable = body.targetType === "thread" ? "forum_threads" : "forum_comments";

		// Toggle transaction — select-then-insert/delete under UNIQUE constraint.
		// We catch SQLITE_CONSTRAINT on the insert path (race between two clients
		// producing duplicate insert) and translate that to a re-run as delete
		// — this keeps the toggle idempotent-looking under concurrency.
		const active = sqlite.transaction((): boolean => {
			const existing = sqlite
				.prepare(`SELECT id FROM ${table} WHERE ${keyCol} = ? AND user_id = ? AND emoji = ?`)
				.get(body.targetId, user.id, body.emoji) as { id: number } | undefined;

			if (existing) {
				sqlite.prepare(`DELETE FROM ${table} WHERE id = ?`).run(existing.id);
				sqlite
					.prepare(
						`UPDATE ${targetTable} SET reaction_count = MAX(0, reaction_count - 1) WHERE id = ?`,
					)
					.run(body.targetId);
				return false;
			}

			try {
				sqlite
					.prepare(
						`INSERT INTO ${table} (${keyCol}, user_id, emoji, created_at) VALUES (?, ?, ?, ?)`,
					)
					.run(body.targetId, user.id, body.emoji, now);
			} catch (e) {
				// UNIQUE conflict — means concurrent insert. Treat as "already on";
				// the next toggle from same client will remove. Return true.
				const msg = (e as Error).message ?? "";
				if (!msg.includes("UNIQUE")) throw e;
				return true;
			}
			sqlite
				.prepare(`UPDATE ${targetTable} SET reaction_count = reaction_count + 1 WHERE id = ?`)
				.run(body.targetId);
			return true;
		})();

		// Post-commit: notify the author (only on insert, not on remove).
		if (active) {
			notifyReaction(body.targetType, body.targetId, user.id, body.emoji).catch(() => {});
		}

		const response: ToggleReactionResponse = {
			ok: true,
			active,
			counts: countReactions(body.targetType, body.targetId),
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
