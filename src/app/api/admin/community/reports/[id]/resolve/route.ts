import { requireModerator } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { notifyReportResolved } from "@/lib/community/notifications";
import type {
	ContentReport,
	ModerationAction,
	ReportReason,
	ReportStatus,
	ResolveReportRequest,
	ResolveReportResponse,
} from "@/lib/community/types";
/**
 * POST /api/admin/community/reports/[id]/resolve — moderatie-beslissing op report.
 *
 * Auth: moderator-only. Origin-check. Geen feature-flag gate — mods moeten
 * kunnen resolven ook als community OFF is.
 *
 * Side-effects (transactional):
 *   - content_reports.status ← resolution
 *   - content_reports.resolved_by, resolved_at, resolution_notes ← actor + now + internalNotes
 *   - moderation_log ← 1 row (action, reason_code, reason_public_text, related_report_id)
 *   - Optioneel: target-level actie (hide/lock/archive/unhide/close_listing/...)
 *   - Bij target-actie + action != no_action: extra moderation_log-row voor die actie
 *
 * Publieke transparantie: `publicReason` is verplicht bij alles behalve
 * `no_action` / `dismissed`. Het komt in `moderation_log.reason_public_text`
 * en is dus zichtbaar op de publieke log.
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const RESOLUTION_STATUSES: ReportStatus[] = ["resolved_ok", "resolved_hidden", "dismissed"];

const ALLOWED_ACTIONS: (ModerationAction | "no_action")[] = [
	"hide",
	"lock",
	"archive",
	"warn_user",
	"suspend_user",
	"close_listing",
	"unhide",
	"no_action",
];

type ReportRow = {
	id: number;
	reporter_id: number | null;
	target_type: ContentReport["targetType"];
	target_id: number;
	reason: ReportReason;
	details: string | null;
	status: ReportStatus;
	resolved_by: number | null;
	resolved_at: number | null;
	resolution_notes: string | null;
	created_at: number;
};

function toReport(row: ReportRow): ContentReport {
	return {
		id: row.id,
		reporterId: row.reporter_id,
		targetType: row.target_type,
		targetId: row.target_id,
		reason: row.reason,
		details: row.details,
		status: row.status,
		resolvedBy: row.resolved_by,
		resolvedAt: row.resolved_at,
		resolutionNotes: row.resolution_notes,
		createdAt: row.created_at,
	};
}

/**
 * Apply a moderation action on the report's target. Each action maps to the
 * SQL mutation needed — intentionally kept as a flat switch so it's obvious
 * what each mod-action does.
 *
 * Returns true if the action actually applied (vs. no-op because target
 * already in that state / missing).
 */
function applyTargetAction(
	targetType: ContentReport["targetType"],
	targetId: number,
	action: ModerationAction | "no_action",
	now: number,
): boolean {
	if (action === "no_action") return false;
	if (targetType === "thread") {
		switch (action) {
			case "hide":
				sqlite
					.prepare("UPDATE forum_threads SET status = 'hidden', updated_at = ? WHERE id = ?")
					.run(now, targetId);
				return true;
			case "lock":
				sqlite
					.prepare(
						"UPDATE forum_threads SET is_locked = 1, status = 'locked', updated_at = ? WHERE id = ?",
					)
					.run(now, targetId);
				return true;
			case "archive":
				sqlite
					.prepare("UPDATE forum_threads SET status = 'archived', updated_at = ? WHERE id = ?")
					.run(now, targetId);
				return true;
			case "unhide":
				sqlite
					.prepare("UPDATE forum_threads SET status = 'published', updated_at = ? WHERE id = ?")
					.run(now, targetId);
				return true;
			default:
				return false;
		}
	}
	if (targetType === "comment") {
		switch (action) {
			case "hide":
				sqlite.prepare("UPDATE forum_comments SET status = 'hidden' WHERE id = ?").run(targetId);
				return true;
			case "unhide":
				sqlite.prepare("UPDATE forum_comments SET status = 'published' WHERE id = ?").run(targetId);
				return true;
			default:
				return false;
		}
	}
	if (targetType === "listing") {
		switch (action) {
			case "close_listing":
				sqlite
					.prepare(
						"UPDATE classifieds_listings SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?",
					)
					.run(now, now, targetId);
				return true;
			case "hide":
				sqlite
					.prepare("UPDATE classifieds_listings SET status = 'hidden', updated_at = ? WHERE id = ?")
					.run(now, targetId);
				return true;
			default:
				return false;
		}
	}
	if (targetType === "user_profile") {
		switch (action) {
			case "suspend_user":
				sqlite.prepare("UPDATE profile_users SET status = 'suspended' WHERE id = ?").run(targetId);
				return true;
			case "warn_user":
				// No DB-state for warnings in v1 — the log row is the warning record.
				return true;
			default:
				return false;
		}
	}
	return false;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	try {
		assertValidOrigin(request);
		const actor = await requireModerator();
		// Floor-limit against runaway mod-client. 200/h is 3/min — well above
		// even a very active mod-session, below automation-script pace.
		applyRateLimit({
			key: `mod_resolve:${actor.id}`,
			limit: 200,
			windowMs: 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});
		const { id } = await params;
		const reportId = Number(id);
		if (!Number.isFinite(reportId)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { id: "Ongeldige report-id" },
			});
		}

		const body = await parseJson<ResolveReportRequest>(request);

		validateField(
			RESOLUTION_STATUSES.includes(body.resolution),
			"resolution",
			"Ongeldige resolution",
		);
		validateField(ALLOWED_ACTIONS.includes(body.action), "action", "Ongeldige action");

		// publicReason verplicht behalve voor no_action + dismissed.
		const needsPublicReason = !(body.action === "no_action" && body.resolution === "dismissed");
		if (needsPublicReason) {
			const text = (body.publicReason ?? "").trim();
			validateField(
				text.length >= 3 && text.length <= 500,
				"publicReason",
				"Geef een korte, publieke toelichting (3-500 tekens)",
			);
		}

		const report = sqlite
			.prepare(
				`SELECT id, reporter_id, target_type, target_id, reason, details, status,
				        resolved_by, resolved_at, resolution_notes, created_at
				   FROM content_reports WHERE id = ?`,
			)
			.get(reportId) as ReportRow | undefined;
		if (!report) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { id: "Report niet gevonden" },
			});
		}

		// Idempotency — already resolved is a 409.
		if (
			report.status === "resolved_ok" ||
			report.status === "resolved_hidden" ||
			report.status === "dismissed"
		) {
			throw new CommunityError("E_REPORT_DUPLICATE", {
				detail: "report already resolved",
			});
		}

		const now = Math.floor(Date.now() / 1000);
		const publicText = (body.publicReason ?? "").trim();
		const reasonCode = body.action === "no_action" ? "no_action" : body.action;

		const logEntryId = sqlite.transaction((): number => {
			// 1. Update report.
			sqlite
				.prepare(
					`UPDATE content_reports
					    SET status = ?,
					        resolved_by = ?,
					        resolved_at = ?,
					        resolution_notes = ?
					  WHERE id = ?`,
				)
				.run(body.resolution, actor.id, now, body.internalNotes ?? null, reportId);

			// 2. Apply target-action.
			const didApply = applyTargetAction(report.target_type, report.target_id, body.action, now);

			// 3. Log the resolve-meta action.
			const metaAction: ModerationAction =
				body.resolution === "dismissed" ? "dismiss_report" : "resolve_report";
			const metaRes = sqlite
				.prepare(
					`INSERT INTO moderation_log
					 (actor_id, actor_role, target_type, target_id, action, reason_code,
					  reason_public_text, related_report_id, created_at)
					 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
				)
				.run(
					actor.id,
					"moderator",
					report.target_type,
					report.target_id,
					metaAction,
					reasonCode,
					publicText || "(geen publieke toelichting)",
					reportId,
					now,
				);
			const metaLogId = Number(metaRes.lastInsertRowid);

			// 4. If we actually took a target-action, log that too.
			if (didApply && body.action !== "no_action") {
				sqlite
					.prepare(
						`INSERT INTO moderation_log
						 (actor_id, actor_role, target_type, target_id, action, reason_code,
						  reason_public_text, related_report_id, created_at)
						 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
					)
					.run(
						actor.id,
						"moderator",
						report.target_type,
						report.target_id,
						body.action,
						reasonCode,
						publicText || "(geen publieke toelichting)",
						reportId,
						now,
					);
			}

			return metaLogId;
		})();

		// Post-commit: notify reporter + target-author.
		notifyReportResolved(reportId, actor.id).catch(() => {});

		const updated = sqlite
			.prepare(
				`SELECT id, reporter_id, target_type, target_id, reason, details, status,
				        resolved_by, resolved_at, resolution_notes, created_at
				   FROM content_reports WHERE id = ?`,
			)
			.get(reportId) as ReportRow;

		const response: ResolveReportResponse = {
			ok: true,
			report: toReport(updated),
			logEntryId,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
