import { toErrorResponse } from "@/lib/community/handler-utils";
import type {
	ModerationAction,
	ModerationLogEntry,
	ModerationLogResponse,
	Pagination,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { unstable_cache } from "next/cache";
/**
 * GET /api/community/moderation-log — publiek leesbaar moderatie-logboek.
 *
 * Transparantie-regel: deze endpoint blijft beschikbaar óók als de
 * community-feature-flag OFF is. Moderatie-beslissingen moeten altijd
 * publiek opvraagbaar zijn — dat is de afspraak met de community.
 *
 * Bewuste keuzes:
 *   - Geen auth-gate (publiek).
 *   - 60s unstable_cache — zelden schrijf-verkeer, verlaagt DB-load op
 *     publieke transparantie-pagina's. Cache-tag `moderation-log` zodat
 *     resolve-flow een revalidate kan triggeren (Sprint 3 UI).
 *   - Sensitieve velden gestript uit response: `resolution_notes`,
 *     `reporter_id` en `reporter_name` worden nooit publiek — mod-only
 *     zijn die in `/api/admin/community/reports`.
 *   - Paginated, default 50/page, max 100.
 */
import { NextResponse } from "next/server";

// Let op: GEEN `export const dynamic = "force-dynamic"` — deze endpoint is
// cacheable (zie unstable_cache hieronder). Shared.md regel "force-dynamic
// niet optioneel" geldt voor pages met cookies()/headers() — deze route
// raakt die niet.
export const revalidate = 60;

const PAGE_SIZE = 50;
const PAGE_MAX = 100;

type LogRow = {
	id: number;
	actor_id: number;
	actor_name: string;
	actor_role: "admin" | "moderator" | "system";
	target_type: "thread" | "comment" | "listing" | "user_profile" | "category";
	target_id: number;
	target_slug: string | null;
	target_category_slug: string | null;
	/** Categorie-slug van de thread waarnaar `target_id` wijst (alleen voor target_type='thread'). */
	thread_category_slug: string | null;
	action: ModerationAction;
	reason_code: string;
	reason_public_text: string;
	related_report_id: number | null;
	created_at: number;
};

function buildTargetUrl(row: LogRow): string | null {
	// Only expose a URL when the target is still publicly reachable — hidden
	// / deleted targets get `null` so the UI renders "(content removed)".
	switch (row.target_type) {
		case "thread":
			return row.target_slug && row.thread_category_slug
				? `/community/${row.thread_category_slug}/${row.target_slug}`
				: null;
		case "listing":
			return row.target_slug ? `/vraag-en-aanbod/${row.target_slug}` : null;
		case "category":
			return row.target_category_slug ? `/community/${row.target_category_slug}` : null;
		case "comment":
			// Comments live inside threads — only the thread URL is exposed, with
			// a #c-<id> anchor. We don't have the thread slug joined at this
			// layer; return null (UI uses action-label-only).
			return null;
		case "user_profile":
			// Per principle-8 (trust-levels intern, niet publiek) → no URL.
			return null;
		default:
			return null;
	}
}

function toEntry(row: LogRow): ModerationLogEntry {
	return {
		id: row.id,
		actorId: row.actor_id,
		actorName: row.actor_name,
		actorRole: row.actor_role,
		targetType: row.target_type,
		targetId: row.target_id,
		targetUrl: buildTargetUrl(row),
		action: row.action,
		reasonCode: row.reason_code,
		reasonPublicText: row.reason_public_text,
		relatedReportId: row.related_report_id,
		createdAt: row.created_at,
	};
}

function readPage(page: number, perPage: number): ModerationLogResponse {
	const offset = (page - 1) * perPage;
	const rows = sqlite
		.prepare(
			`SELECT l.id, l.actor_id, u.name AS actor_name, l.actor_role,
			        l.target_type, l.target_id, l.action, l.reason_code,
			        l.reason_public_text, l.related_report_id, l.created_at,
			        t.slug AS target_slug, c.slug AS target_category_slug,
			        tc.slug AS thread_category_slug
			   FROM moderation_log l
			   JOIN profile_users u ON u.id = l.actor_id
			   LEFT JOIN forum_threads t
			          ON t.id = l.target_id AND l.target_type = 'thread' AND t.deleted_at IS NULL
			   LEFT JOIN forum_categories c
			          ON c.id = l.target_id AND l.target_type = 'category'
			   LEFT JOIN forum_categories tc
			          ON tc.id = t.category_id
			  ORDER BY l.created_at DESC, l.id DESC
			  LIMIT ? OFFSET ?`,
		)
		.all(perPage, offset) as LogRow[];
	const total = (sqlite.prepare("SELECT COUNT(*) as n FROM moderation_log").get() as { n: number })
		.n;
	const pagination: Pagination = {
		page,
		perPage,
		total,
		hasMore: page * perPage < total,
	};
	return { entries: rows.map(toEntry), pagination };
}

const cachedPage = unstable_cache(
	async (page: number, perPage: number) => readPage(page, perPage),
	["community.moderation-log"],
	{ revalidate: 60, tags: ["moderation-log"] },
);

export async function GET(request: Request) {
	try {
		const url = new URL(request.url);
		const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
		const perPageRaw = Number(url.searchParams.get("perPage") ?? PAGE_SIZE);
		const perPage = Math.min(
			PAGE_MAX,
			Math.max(1, Number.isFinite(perPageRaw) ? perPageRaw : PAGE_SIZE),
		);
		const body = await cachedPage(page, perPage);
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}
