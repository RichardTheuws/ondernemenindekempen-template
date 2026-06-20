import { isClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { toListingSummary } from "@/lib/classifieds/helpers";
import { CommunityError } from "@/lib/community/errors";
import { isCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	getClientIp,
	parseJson,
	toErrorResponse,
} from "@/lib/community/handler-utils";
import { generateExcerpt } from "@/lib/community/markdown";
import type {
	ForumComment,
	ForumThreadSummary,
	Pagination,
	ReactionEmoji,
	SearchRequest,
	SearchResponse,
	SearchResultHit,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
/**
 * POST /api/community/search — FTS5-zoek over threads + comments.
 *
 * V1-scope (Sprint 2): threads + comments. Listings volgen in Sprint 3 —
 * hier al in de response-union-type zodat UI niet hoeft te wijzigen.
 *
 * FTS5 escape-regels: dubbele aanhalingstekens omwrappen gebruikersinput
 * en interne `"` verdubbelen. Dit neutraliseert `*`, `-`, `:`, `NEAR()`,
 * kolommen-prefixen enzovoort. Het is een "fuzzy match"-modus (token-match),
 * geen boolean-query — dat is de juiste default voor eindgebruikers.
 *
 * Feature-flag OFF → we retourneren 200-woord-previews van publieke threads,
 * conform de transparantie-regel dat landing-preview blijft werken. Comments
 * worden in dat geval overgeslagen (preview-scope = thread-headlines).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;
const QUERY_MIN = 2;
const QUERY_MAX = 200;
const RATE_LIMIT_PER_MIN = 30;

/**
 * Escape user input for FTS5 MATCH: wrap in double quotes and double any
 * internal quotes. This turns `foo* NEAR bar` into the literal token-stream
 * `"foo* NEAR bar"` which FTS5 tokenises safely.
 */
function escapeFts5(raw: string): string {
	const cleaned = raw.replace(/"/g, '""');
	return `"${cleaned}"`;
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

type ThreadRow = {
	id: number;
	slug: string;
	category_id: number;
	title: string;
	body: string;
	status: ForumThreadSummary["status"];
	is_pinned: number;
	is_locked: number;
	is_anonymous: number;
	country: "nl" | "be" | null;
	view_count: number;
	comment_count: number;
	reaction_count: number;
	last_activity_at: number;
	created_at: number;
	author_id: number;
	author_name: string;
	category_slug: string;
	category_name: string;
};

function toThreadSummary(row: ThreadRow): ForumThreadSummary {
	return {
		id: row.id,
		slug: row.slug,
		categoryId: row.category_id,
		categorySlug: row.category_slug,
		categoryName: row.category_name,
		title: row.title,
		excerpt: generateExcerpt(row.body),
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
	};
}

export async function POST(request: Request) {
	try {
		const ip = await getClientIp();
		applyRateLimit({
			key: `community_search:${ip}`,
			limit: RATE_LIMIT_PER_MIN,
			windowMs: 60 * 1000,
			code: "E_GLOBAL_BURST_LIMIT",
		});

		const body = await parseJson<SearchRequest>(request);
		const rawQuery = (body.q ?? "").trim();
		if (rawQuery.length < QUERY_MIN) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { q: "Zoekterm moet minstens 2 tekens zijn" },
			});
		}
		if (rawQuery.length > QUERY_MAX) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { q: "Zoekterm te lang" },
			});
		}
		const matchQuery = escapeFts5(rawQuery);
		const page = Math.max(1, Number(body.page ?? 1));
		const offset = (page - 1) * PAGE_SIZE;

		const enabled = await isCommunityEnabled();
		const classifiedsOn = await isClassifiedsEnabled();
		const wantThreads = !body.types || body.types.includes("thread");
		const wantComments = enabled && (!body.types || body.types.includes("comment"));
		const wantListings = classifiedsOn && (!body.types || body.types.includes("listing"));

		const results: SearchResultHit[] = [];
		let total = 0;

		// Thread search — always available (preview-scope honours landing).
		if (wantThreads) {
			let threadRows: Array<ThreadRow & { snippet: string }> = [];
			try {
				const categoryFilter = body.categoryId ? "AND t.category_id = ?" : "";
				const countryFilter = body.country ? "AND t.country = ?" : "";
				const params: (string | number)[] = [matchQuery];
				if (body.categoryId) params.push(body.categoryId);
				if (body.country) params.push(body.country);

				threadRows = sqlite
					.prepare(
						`SELECT t.id, t.slug, t.category_id, t.title, t.body, t.status,
						        t.is_pinned, t.is_locked, t.is_anonymous, t.country,
						        t.view_count, t.comment_count, t.reaction_count,
						        t.last_activity_at, t.created_at, t.author_id,
						        u.name AS author_name,
						        c.slug AS category_slug, c.name AS category_name,
						        snippet(forum_threads_fts, 1, '<mark>', '</mark>', '…', 20) AS snippet
						   FROM forum_threads_fts
						   JOIN forum_threads t ON t.rowid = forum_threads_fts.rowid
						   JOIN profile_users u ON u.id = t.author_id
						   JOIN forum_categories c ON c.id = t.category_id
						  WHERE forum_threads_fts MATCH ?
						    AND t.deleted_at IS NULL
						    AND t.status IN ('published','archived','locked')
						    ${categoryFilter}
						    ${countryFilter}
						  ORDER BY rank
						  LIMIT ? OFFSET ?`,
					)
					.all(...params, PAGE_SIZE, offset) as Array<ThreadRow & { snippet: string }>;

				const countRow = sqlite
					.prepare(
						`SELECT COUNT(*) as n
						   FROM forum_threads_fts
						   JOIN forum_threads t ON t.rowid = forum_threads_fts.rowid
						  WHERE forum_threads_fts MATCH ?
						    AND t.deleted_at IS NULL
						    AND t.status IN ('published','archived','locked')
						    ${categoryFilter}
						    ${countryFilter}`,
					)
					.get(...params) as { n: number };
				total += countRow.n;
			} catch (e) {
				// FTS5 query malformed (shouldn't happen given escapeFts5) — degrade
				// gracefully to empty result, surface as 503 on higher layer.
				if ((e as Error).message?.includes("fts5")) {
					throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
				}
				throw e;
			}

			for (const row of threadRows) {
				results.push({
					type: "thread",
					thread: toThreadSummary(row),
					snippet: row.snippet,
				});
			}
		}

		if (wantComments) {
			try {
				const commentRows = sqlite
					.prepare(
						`SELECT c.id, c.thread_id, c.author_id, c.parent_comment_id,
						        c.body, c.body_html, c.status, c.is_anonymous,
						        c.reaction_count, c.created_at, c.edited_at, c.deleted_at,
						        u.name AS author_name,
						        snippet(forum_comments_fts, 0, '<mark>', '</mark>', '…', 20) AS snippet
						   FROM forum_comments_fts
						   JOIN forum_comments c ON c.rowid = forum_comments_fts.rowid
						   JOIN profile_users u ON u.id = c.author_id
						  WHERE forum_comments_fts MATCH ?
						    AND c.deleted_at IS NULL
						    AND c.status IN ('published','edited')
						  ORDER BY rank
						  LIMIT ? OFFSET ?`,
					)
					.all(matchQuery, PAGE_SIZE, offset) as Array<{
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
					snippet: string;
				}>;

				// Batch-load the parent threads we need.
				const parentThreadIds = [...new Set(commentRows.map((c) => c.thread_id))];
				const threadByComment = new Map<number, ForumThreadSummary>();
				if (parentThreadIds.length > 0) {
					const placeholders = parentThreadIds.map(() => "?").join(",");
					const parentRows = sqlite
						.prepare(
							`SELECT t.id, t.slug, t.category_id, t.title, t.body, t.status,
							        t.is_pinned, t.is_locked, t.is_anonymous, t.country,
							        t.view_count, t.comment_count, t.reaction_count,
							        t.last_activity_at, t.created_at, t.author_id,
							        u.name AS author_name,
							        c.slug AS category_slug, c.name AS category_name
							   FROM forum_threads t
							   JOIN profile_users u ON u.id = t.author_id
							   JOIN forum_categories c ON c.id = t.category_id
							  WHERE t.id IN (${placeholders}) AND t.deleted_at IS NULL`,
						)
						.all(...parentThreadIds) as ThreadRow[];
					const byId = new Map<number, ForumThreadSummary>();
					for (const r of parentRows) byId.set(r.id, toThreadSummary(r));
					for (const c of commentRows) {
						const t = byId.get(c.thread_id);
						if (t) threadByComment.set(c.id, t);
					}
				}

				const countRow = sqlite
					.prepare(
						`SELECT COUNT(*) as n
						   FROM forum_comments_fts
						   JOIN forum_comments c ON c.rowid = forum_comments_fts.rowid
						  WHERE forum_comments_fts MATCH ?
						    AND c.deleted_at IS NULL
						    AND c.status IN ('published','edited')`,
					)
					.get(matchQuery) as { n: number };
				total += countRow.n;

				for (const row of commentRows) {
					const parentThread = threadByComment.get(row.id);
					if (!parentThread) continue; // parent deleted / hidden
					const comment: ForumComment = {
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
					results.push({
						type: "comment",
						comment,
						thread: parentThread,
						snippet: row.snippet,
					});
				}
			} catch (e) {
				if ((e as Error).message?.includes("fts5")) {
					throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
				}
				throw e;
			}
		}

		// Classifieds search — Sprint 3 wiring. FTS5 over title/description, with
		// standard public-visibility filter (status='published', not deleted,
		// not expired). Reuses toListingSummary so the hero-image/excerpt/author
		// shape matches list-view exactly — no type drift.
		if (wantListings) {
			try {
				const now = Math.floor(Date.now() / 1000);
				const listingRows = sqlite
					.prepare(
						`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name,
						        snippet(classifieds_listings_fts, 1, '<mark>', '</mark>', '…', 20) AS snippet
						   FROM classifieds_listings_fts
						   JOIN classifieds_listings l ON l.rowid = classifieds_listings_fts.rowid
						   LEFT JOIN profile_users u ON u.id = l.author_id
						   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
						   LEFT JOIN categories cat ON cat.id = l.category_id
						  WHERE classifieds_listings_fts MATCH ?
						    AND l.deleted_at IS NULL
						    AND l.status = 'published'
						    AND l.valid_until > ?
						    ${body.country ? "AND l.country = ?" : ""}
						  ORDER BY rank
						  LIMIT ? OFFSET ?`,
					)
					.all(
						...(body.country
							? [matchQuery, now, body.country, PAGE_SIZE, offset]
							: [matchQuery, now, PAGE_SIZE, offset]),
					) as Array<Parameters<typeof toListingSummary>[0] & { snippet: string }>;

				const countRow = sqlite
					.prepare(
						`SELECT COUNT(*) as n
						   FROM classifieds_listings_fts
						   JOIN classifieds_listings l ON l.rowid = classifieds_listings_fts.rowid
						  WHERE classifieds_listings_fts MATCH ?
						    AND l.deleted_at IS NULL
						    AND l.status = 'published'
						    AND l.valid_until > ?
						    ${body.country ? "AND l.country = ?" : ""}`,
					)
					.get(...(body.country ? [matchQuery, now, body.country] : [matchQuery, now])) as {
					n: number;
				};
				total += countRow.n;

				for (const row of listingRows) {
					results.push({
						type: "listing",
						listing: toListingSummary(row),
						snippet: row.snippet,
					});
				}
			} catch (e) {
				if ((e as Error).message?.includes("fts5")) {
					throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
				}
				throw e;
			}
		}

		const pagination: Pagination = {
			page,
			perPage: PAGE_SIZE,
			total,
			hasMore: page * PAGE_SIZE < total,
		};

		const response: SearchResponse = { results, pagination };
		return NextResponse.json(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
