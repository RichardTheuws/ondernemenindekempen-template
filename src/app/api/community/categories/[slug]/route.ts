import { CommunityError } from "@/lib/community/errors";
import { isCommunityEnabled } from "@/lib/community/feature-flag";
import { toErrorResponse } from "@/lib/community/handler-utils";
import { generateExcerpt } from "@/lib/community/markdown";
import type {
	CategoryDetailResponse,
	ForumCategoryDetail,
	ForumThreadSummary,
	Pillar,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
/**
 * GET /api/community/categories/[slug]
 *
 * Category detail + first page of threads. Publiek leesbaar (preview-mode
 * wanneer feature-flag OFF — threads-lijst verborgen, alleen categorie-meta).
 *
 * Paginated: 20 threads/page, sort = pinned-first, dan lastActivityAt DESC.
 * Excludes `hidden` / `under_review` / soft-deleted threads in publieke view.
 *
 * `force-dynamic` — response bevat potentieel per-user velden later (sub-status
 * wordt in een aparte endpoint aangehouden om unstable_cache makkelijk te maken,
 * maar de publieke threadlijst kan per-viewer cookies raken via
 * analytics-headers).
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type CategoryRow = {
	id: number;
	slug: string;
	name: string;
	description: string | null;
	parent_id: number | null;
	pillar: string;
	moderator_group_id: number | null;
	sort_order: number;
	is_btw_helpdesk: number;
	is_anonymous_allowed: number;
	country_scope: "all" | "nl" | "be";
	min_trust_level: number;
	thread_count: number;
	last_activity_at: number | null;
	created_at: number;
};

type ThreadRow = {
	id: number;
	slug: string;
	category_id: number;
	title: string;
	body: string;
	status: ForumThreadSummary["status"];
	is_pinned: number;
	is_locked: number;
	country: "nl" | "be" | null;
	view_count: number;
	comment_count: number;
	reaction_count: number;
	last_activity_at: number;
	created_at: number;
	author_id: number;
	is_anonymous: number;
	author_name: string;
};

export async function GET(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		const { slug } = await params;
		const url = new URL(request.url);
		const page = Math.max(1, Number(url.searchParams.get("page") ?? 1));
		const offset = (page - 1) * PAGE_SIZE;

		const row = sqlite
			.prepare(
				`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
				        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
				        min_trust_level, thread_count, last_activity_at, created_at
				   FROM forum_categories WHERE slug = ?`,
			)
			.get(slug) as CategoryRow | undefined;

		if (!row) {
			throw new CommunityError("E_CATEGORY_NOT_FOUND");
		}

		const category: ForumCategoryDetail = {
			id: row.id,
			slug: row.slug,
			name: row.name,
			description: row.description,
			parentId: row.parent_id,
			pillar: row.pillar as Pillar,
			moderatorGroupId: row.moderator_group_id,
			sortOrder: row.sort_order,
			isBtwHelpdesk: row.is_btw_helpdesk === 1,
			isAnonymousAllowed: row.is_anonymous_allowed === 1,
			countryScope: row.country_scope,
			minTrustLevel: clampTrust(row.min_trust_level),
			threadCount: row.thread_count,
			lastActivityAt: row.last_activity_at,
			createdAt: row.created_at,
			rulesMd: null,
			subscription: null,
		};

		// If the feature-flag is off, we still render category-meta (preview)
		// but skip the threads list. This keeps the landing-preview working
		// without mutations being possible.
		const enabled = await isCommunityEnabled();

		let threads: ForumThreadSummary[] = [];
		let total = 0;
		if (enabled) {
			const countRow = sqlite
				.prepare(
					"SELECT COUNT(*) as n FROM forum_threads WHERE category_id = ? AND status IN ('published','archived','locked') AND deleted_at IS NULL",
				)
				.get(row.id) as { n: number };
			total = countRow.n;

			const threadRows = sqlite
				.prepare(
					`SELECT t.id, t.slug, t.category_id, t.title, t.body, t.status,
					        t.is_pinned, t.is_locked, t.country, t.view_count,
					        t.comment_count, t.reaction_count, t.last_activity_at, t.created_at,
					        t.author_id, t.is_anonymous, u.name AS author_name
					   FROM forum_threads t
					   JOIN profile_users u ON u.id = t.author_id
					  WHERE t.category_id = ?
					    AND t.status IN ('published','archived','locked')
					    AND t.deleted_at IS NULL
					  ORDER BY t.is_pinned DESC, t.last_activity_at DESC
					  LIMIT ? OFFSET ?`,
				)
				.all(row.id, PAGE_SIZE, offset) as ThreadRow[];

			threads = threadRows.map((t) => ({
				id: t.id,
				slug: t.slug,
				categoryId: t.category_id,
				categorySlug: row.slug,
				categoryName: row.name,
				title: t.title,
				excerpt: generateExcerpt(t.body),
				status: t.status,
				isPinned: t.is_pinned === 1,
				isLocked: t.is_locked === 1,
				country: t.country,
				authorName: t.is_anonymous === 1 ? "Anoniem lid" : t.author_name,
				authorSlug: null,
				authorLogoUrl: null,
				viewCount: t.view_count,
				commentCount: t.comment_count,
				reactionCount: t.reaction_count,
				lastActivityAt: t.last_activity_at,
				createdAt: t.created_at,
			}));
		}

		const body: CategoryDetailResponse = {
			category,
			threads,
			pagination: {
				page,
				perPage: PAGE_SIZE,
				total,
				hasMore: page * PAGE_SIZE < total,
			},
		};
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

function clampTrust(n: number): 0 | 1 | 2 | 3 {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	return n === 1 ? 1 : 2;
}
