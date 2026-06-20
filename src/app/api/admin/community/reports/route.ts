import { requireModerator } from "@/lib/community/auth";
import { toErrorResponse } from "@/lib/community/handler-utils";
import type {
	ContentReport,
	ModQueueEntry,
	ModQueueResponse,
	Pagination,
	ReportReason,
	ReportStatus,
} from "@/lib/community/types";
import { REPORT_STATUSES } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
/**
 * GET /api/admin/community/reports — moderator-queue van open reports.
 *
 * Auth: moderator-only. Zonder is_moderator krijg je 403 E_TRUST_LEVEL_TOO_LOW.
 * Bewust GEEN feature-flag gate — mod-queue moet beschikbaar blijven als de
 * community-feature getoggled wordt; mods moeten altijd bestaande reports
 * kunnen afhandelen.
 *
 * Filter: `?status=open,under_review` (default), `?status=all` om alle statussen
 * te tonen. Paginated 50/page.
 *
 * Response includes target-snapshots zodat moderators kunnen beslissen
 * zonder door te klikken — ook nuttig als target inmiddels is bewerkt/hidden.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;
const PAGE_MAX = 100;

const DEFAULT_STATUSES: ReportStatus[] = ["open", "under_review"];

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
	reporter_name: string | null;
};

function parseStatusFilter(raw: string | null): ReportStatus[] {
	if (!raw || raw.trim() === "") return DEFAULT_STATUSES;
	if (raw === "all") return [...REPORT_STATUSES];
	const parts = raw
		.split(",")
		.map((s) => s.trim())
		.filter((s): s is ReportStatus => (REPORT_STATUSES as readonly string[]).includes(s));
	return parts.length === 0 ? DEFAULT_STATUSES : parts;
}

function fetchTargetSnapshot(
	targetType: ContentReport["targetType"],
	targetId: number,
): ModQueueEntry["targetSnapshot"] {
	if (targetType === "thread") {
		const row = sqlite
			.prepare(
				`SELECT t.title, t.body, t.slug, c.slug AS category_slug
				   FROM forum_threads t
				   JOIN forum_categories c ON c.id = t.category_id
				  WHERE t.id = ?`,
			)
			.get(targetId) as
			| { title: string; body: string; slug: string; category_slug: string }
			| undefined;
		if (!row) return { type: "thread", title: "(verwijderd)", body: "", url: null };
		return {
			type: "thread",
			title: row.title,
			body: row.body.slice(0, 1000),
			url: `/community/${row.category_slug}/${row.slug}`,
		};
	}
	if (targetType === "comment") {
		const row = sqlite
			.prepare(
				`SELECT c.body, t.slug AS thread_slug, t.title AS thread_title,
				        fc.slug AS category_slug
				   FROM forum_comments c
				   JOIN forum_threads t ON t.id = c.thread_id
				   JOIN forum_categories fc ON fc.id = t.category_id
				  WHERE c.id = ?`,
			)
			.get(targetId) as
			| { body: string; thread_slug: string; thread_title: string; category_slug: string }
			| undefined;
		if (!row) return { type: "comment", title: "(verwijderd)", body: "", url: null };
		return {
			type: "comment",
			title: row.thread_title,
			body: row.body.slice(0, 1000),
			url: `/community/${row.category_slug}/${row.thread_slug}#c-${targetId}`,
		};
	}
	if (targetType === "listing") {
		const row = sqlite
			.prepare("SELECT title, description, slug FROM classifieds_listings WHERE id = ?")
			.get(targetId) as { title: string; description: string; slug: string } | undefined;
		if (!row) return { type: "listing", title: "(verwijderd)", body: "", url: null };
		return {
			type: "listing",
			title: row.title,
			body: row.description.slice(0, 1000),
			url: `/vraag-en-aanbod/${row.slug}`,
		};
	}
	// user_profile
	const row = sqlite.prepare("SELECT name FROM profile_users WHERE id = ?").get(targetId) as
		| { name: string }
		| undefined;
	return {
		type: "user_profile",
		title: row?.name ?? "(onbekende gebruiker)",
		body: "",
		url: null,
	};
}

function fetchTargetAuthor(
	targetType: ContentReport["targetType"],
	targetId: number,
): string | null {
	if (targetType === "thread") {
		const row = sqlite
			.prepare(
				`SELECT u.name AS author_name
				   FROM forum_threads t
				   JOIN profile_users u ON u.id = t.author_id
				  WHERE t.id = ?`,
			)
			.get(targetId) as { author_name: string } | undefined;
		return row?.author_name ?? null;
	}
	if (targetType === "comment") {
		const row = sqlite
			.prepare(
				`SELECT u.name AS author_name
				   FROM forum_comments c
				   JOIN profile_users u ON u.id = c.author_id
				  WHERE c.id = ?`,
			)
			.get(targetId) as { author_name: string } | undefined;
		return row?.author_name ?? null;
	}
	if (targetType === "listing") {
		const row = sqlite
			.prepare(
				`SELECT u.name AS author_name
				   FROM classifieds_listings l
				   JOIN profile_users u ON u.id = l.author_id
				  WHERE l.id = ?`,
			)
			.get(targetId) as { author_name: string } | undefined;
		return row?.author_name ?? null;
	}
	const row = sqlite.prepare("SELECT name FROM profile_users WHERE id = ?").get(targetId) as
		| { name: string }
		| undefined;
	return row?.name ?? null;
}

function countOpenReports(targetType: ContentReport["targetType"], targetId: number): number {
	const row = sqlite
		.prepare(
			`SELECT COUNT(*) as n FROM content_reports
			  WHERE target_type = ? AND target_id = ?
			    AND status IN ('open','under_review')`,
		)
		.get(targetType, targetId) as { n: number };
	return row.n;
}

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

export async function GET(request: Request) {
	try {
		await requireModerator();
		const url = new URL(request.url);
		const statuses = parseStatusFilter(url.searchParams.get("status"));
		const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
		const perPageRaw = Number(url.searchParams.get("perPage") ?? PAGE_SIZE);
		const perPage = Math.min(
			PAGE_MAX,
			Math.max(1, Number.isFinite(perPageRaw) ? perPageRaw : PAGE_SIZE),
		);
		const offset = (page - 1) * perPage;

		const placeholders = statuses.map(() => "?").join(",");
		const rows = sqlite
			.prepare(
				`SELECT r.id, r.reporter_id, r.target_type, r.target_id, r.reason,
				        r.details, r.status, r.resolved_by, r.resolved_at, r.resolution_notes,
				        r.created_at, u.name AS reporter_name
				   FROM content_reports r
				   LEFT JOIN profile_users u ON u.id = r.reporter_id
				  WHERE r.status IN (${placeholders})
				  ORDER BY r.created_at ASC
				  LIMIT ? OFFSET ?`,
			)
			.all(...statuses, perPage, offset) as ReportRow[];

		const countRow = sqlite
			.prepare(`SELECT COUNT(*) as n FROM content_reports WHERE status IN (${placeholders})`)
			.get(...statuses) as { n: number };

		const entries: ModQueueEntry[] = rows.map((row) => ({
			report: toReport(row),
			targetSnapshot: fetchTargetSnapshot(row.target_type, row.target_id),
			reporterName: row.reporter_name,
			targetAuthorName: fetchTargetAuthor(row.target_type, row.target_id),
			openReportCount: countOpenReports(row.target_type, row.target_id),
		}));

		const pagination: Pagination = {
			page,
			perPage,
			total: countRow.n,
			hasMore: page * perPage < countRow.n,
		};
		const body: ModQueueResponse = { reports: entries, pagination };
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}
