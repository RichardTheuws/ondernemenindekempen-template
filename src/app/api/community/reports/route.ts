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
import { notifyReportCreated } from "@/lib/community/notifications";
import type { CreateReportRequest, CreateReportResponse } from "@/lib/community/types";
import { REPORT_REASONS } from "@/lib/community/types";
/**
 * POST /api/community/reports — create content report op thread/comment/listing/user_profile.
 *
 * Rules:
 *   - 1 report per (reporter, target) (UNIQUE constraint) → duplicate → 409
 *     E_REPORT_DUPLICATE.
 *   - 5/dag/user → rate-limit E_REPORT_RATE_LIMIT.
 *   - Na 2 open reports op hetzelfde target → status target=`under_review`
 *     en we geven `targetWentUnderReview=true` terug.
 *   - Fires `notifyReportCreated()` (post-commit) naar mods.
 *
 * Auth: session required, feature-flag + origin-check.
 * ALTCHA-solution: in types.ts verplicht veld, maar Sprint 2 heeft nog geen
 * ALTCHA-service geïntegreerd → we accepteren elke non-empty string. Dit
 * wordt in Sprint 4 op de verify-call aangesloten (zie thread-create TODO).
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const REPORTS_PER_DAY = 5;
const AUTO_REVIEW_THRESHOLD = 2;

const TARGET_TYPES = ["thread", "comment", "listing", "user_profile"] as const;
type TargetType = (typeof TARGET_TYPES)[number];

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<CreateReportRequest>(request);

		validateField(
			TARGET_TYPES.includes(body.targetType as TargetType),
			"targetType",
			"Ongeldig target type",
		);
		validateField(
			typeof body.targetId === "number" && body.targetId > 0,
			"targetId",
			"Ongeldige target id",
		);
		if (!REPORT_REASONS.includes(body.reason)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { reason: "Ongeldige reden" },
			});
		}
		if (body.reason === "other") {
			const details = (body.details ?? "").trim();
			validateField(
				details.length >= 3 && details.length <= 1000,
				"details",
				"Bij 'Anders' is een korte toelichting verplicht",
			);
		}
		if (!body.altchaSolution || body.altchaSolution.length === 0) {
			throw new CommunityError("E_ALTCHA_FAILED");
		}

		// Rate-limit: 5/dag.
		applyRateLimit({
			key: `report_create:${user.id}`,
			limit: REPORTS_PER_DAY,
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_REPORT_RATE_LIMIT",
		});

		// Target moet bestaan.
		if (body.targetType === "thread") {
			const row = sqlite
				.prepare("SELECT id, deleted_at FROM forum_threads WHERE id = ?")
				.get(body.targetId) as { id: number; deleted_at: number | null } | undefined;
			if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
			if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");
		} else if (body.targetType === "comment") {
			const row = sqlite
				.prepare("SELECT id, deleted_at FROM forum_comments WHERE id = ?")
				.get(body.targetId) as { id: number; deleted_at: number | null } | undefined;
			if (!row) throw new CommunityError("E_COMMENT_NOT_FOUND");
			if (row.deleted_at) throw new CommunityError("E_COMMENT_NOT_FOUND");
		}

		// Duplicate check — same reporter+target+open/under_review status.
		const dup = sqlite
			.prepare(
				`SELECT id FROM content_reports
				  WHERE reporter_id = ? AND target_type = ? AND target_id = ?
				    AND status IN ('open','under_review')`,
			)
			.get(user.id, body.targetType, body.targetId) as { id: number } | undefined;
		if (dup) throw new CommunityError("E_REPORT_DUPLICATE");

		const now = Math.floor(Date.now() / 1000);
		let targetWentUnderReview = false;

		const reportId = sqlite.transaction((): number => {
			const res = sqlite
				.prepare(
					`INSERT INTO content_reports
					 (reporter_id, target_type, target_id, reason, details, status, created_at)
					 VALUES (?, ?, ?, ?, ?, 'open', ?)`,
				)
				.run(user.id, body.targetType, body.targetId, body.reason, body.details ?? null, now);
			const newId = Number(res.lastInsertRowid);

			// Bump report_count on target when it's a thread/comment.
			if (body.targetType === "thread") {
				sqlite
					.prepare("UPDATE forum_threads SET report_count = report_count + 1 WHERE id = ?")
					.run(body.targetId);
			} else if (body.targetType === "comment") {
				sqlite
					.prepare("UPDATE forum_comments SET report_count = report_count + 1 WHERE id = ?")
					.run(body.targetId);
			}

			// Auto-under-review after N open reports.
			const openCount = sqlite
				.prepare(
					`SELECT COUNT(*) as n FROM content_reports
					  WHERE target_type = ? AND target_id = ?
					    AND status IN ('open','under_review')`,
				)
				.get(body.targetType, body.targetId) as { n: number };
			if (openCount.n >= AUTO_REVIEW_THRESHOLD) {
				if (body.targetType === "thread") {
					const cur = sqlite
						.prepare("SELECT status FROM forum_threads WHERE id = ?")
						.get(body.targetId) as { status: string } | undefined;
					if (cur && cur.status === "published") {
						sqlite
							.prepare(
								"UPDATE forum_threads SET status = 'under_review', updated_at = ? WHERE id = ?",
							)
							.run(now, body.targetId);
						targetWentUnderReview = true;
					}
				} else if (body.targetType === "comment") {
					const cur = sqlite
						.prepare("SELECT status FROM forum_comments WHERE id = ?")
						.get(body.targetId) as { status: string } | undefined;
					if (cur && (cur.status === "published" || cur.status === "edited")) {
						sqlite
							.prepare("UPDATE forum_comments SET status = 'under_review' WHERE id = ?")
							.run(body.targetId);
						targetWentUnderReview = true;
					}
				}
			}

			return newId;
		})();

		// Post-commit: notify mods.
		notifyReportCreated(reportId).catch(() => {});

		const response: CreateReportResponse = {
			ok: true,
			reportId,
			targetWentUnderReview,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}
