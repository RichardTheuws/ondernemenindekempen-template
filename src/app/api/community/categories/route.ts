import { toErrorResponse } from "@/lib/community/handler-utils";
import type { CategoriesListResponse, ForumCategory, Pillar } from "@/lib/community/types";
import { PILLARS } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
/**
 * GET /api/community/categories
 *
 * Publiek leesbaar (ook bij feature-flag OFF, want landing-preview mag
 * renderen en mod-log is transparency-pledge). Geen auth vereist.
 *
 * Groepeert categorieën per pillar, sorteert op sortOrder (ASC), dan naam.
 * `threadCount` + `lastActivityAt` zijn denormalised; we lezen ze direct.
 *
 * Force-dynamic: we leveren plain JSON, geen cookies, maar een
 * unstable_cache-hit van 5 min betekent dat dezelfde JSON herbruikbaar is.
 * We gebruiken GÉÉN force-dynamic — categories mag prerenderen.
 */
import { unstable_cache } from "next/cache";
import { NextResponse } from "next/server";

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

function readCategories(): ForumCategory[] {
	const rows = sqlite
		.prepare(
			`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
			        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
			        min_trust_level, thread_count, last_activity_at, created_at
			   FROM forum_categories
			  ORDER BY sort_order ASC, name ASC`,
		)
		.all() as CategoryRow[];

	return rows.map((r) => ({
		id: r.id,
		slug: r.slug,
		name: r.name,
		description: r.description,
		parentId: r.parent_id,
		pillar: r.pillar as Pillar,
		moderatorGroupId: r.moderator_group_id,
		sortOrder: r.sort_order,
		isBtwHelpdesk: r.is_btw_helpdesk === 1,
		isAnonymousAllowed: r.is_anonymous_allowed === 1,
		countryScope: r.country_scope,
		minTrustLevel: clamp(r.min_trust_level),
		threadCount: r.thread_count,
		lastActivityAt: r.last_activity_at,
		createdAt: r.created_at,
	}));
}

function clamp(n: number): 0 | 1 | 2 | 3 {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	return n === 1 ? 1 : 2;
}

const cachedList = unstable_cache(
	async () => {
		const categories = readCategories();
		const grouped: CategoriesListResponse["pillars"] = PILLARS.map((pillar) => ({
			pillar,
			categories: categories.filter((c) => c.pillar === pillar),
		}));
		return { pillars: grouped };
	},
	["community.categories"],
	{ revalidate: 300, tags: ["forum-categories"] },
);

export async function GET() {
	try {
		const body: CategoriesListResponse = await cachedList();
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}
