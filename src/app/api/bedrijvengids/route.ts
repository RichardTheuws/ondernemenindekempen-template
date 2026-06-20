import { browseOrderClauses } from "@/lib/bedrijvengids-sort";
import { db } from "@/lib/db";
import { businessCategories, businesses, categories } from "@/lib/db/schema";
import { searchBusinessIds } from "@/lib/db/search";
import { getDorpenForCountry, getGemeenten } from "@/lib/gemeenten";
import { and, asc, eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

const PAGE_SIZE = 24;

export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const zoekterm = params.get("zoek")?.trim() ?? "";
	const categorieSlug = params.get("categorie")?.trim() ?? "";
	const gemeenteSlug = params.get("gemeente")?.trim() ?? "";
	const landFilter = params.get("land")?.trim() ?? "";
	const page = Math.max(1, Number(params.get("pagina")) || 1);

	const conditions = [eq(businesses.status, "active")];

	// FTS5 search — store ranked IDs for later sort
	let ftsRankedIds: number[] | null = null;
	if (zoekterm) {
		const ftsIds = searchBusinessIds(zoekterm);
		if (ftsIds !== null && ftsIds.length > 0) {
			ftsRankedIds = ftsIds;
			conditions.push(
				sql`${businesses.id} IN (${sql.join(
					ftsIds.map((id) => sql`${id}`),
					sql`, `,
				)})`,
			);
		} else if (ftsIds !== null && ftsIds.length === 0) {
			return NextResponse.json({ items: [], totalCount: 0 });
		} else {
			// Fallback LIKE search (FTS unavailable)
			conditions.push(
				sql`(${businesses.name} LIKE ${`%${zoekterm}%`} OR ${businesses.shortDescription} LIKE ${`%${zoekterm}%`} OR ${businesses.city} LIKE ${`%${zoekterm}%`})`,
			);
		}
	}

	// Category filter
	let activeCategoryId: number | null = null;
	if (categorieSlug) {
		const cat = db
			.select({ id: categories.id })
			.from(categories)
			.where(eq(categories.slug, categorieSlug))
			.get();
		if (cat) activeCategoryId = cat.id;
	}

	// Gemeente filter
	if (gemeenteSlug) {
		const g = getGemeenten().find((g) => g.slug === gemeenteSlug);
		if (g) {
			const dorpenCondition = g.dorpen.map(
				(d) => sql`LOWER(${businesses.city}) = ${d.toLowerCase()}`,
			);
			conditions.push(sql`(${sql.join(dorpenCondition, sql` OR `)})`);
		}
	}

	// Country filter (only when no gemeente is selected)
	if (landFilter && !gemeenteSlug) {
		const country = landFilter === "nl" ? "NL" : "BE";
		const dorpen = getDorpenForCountry(country);
		if (dorpen.length > 0) {
			const dorpenCondition = dorpen.map((d) => sql`LOWER(${businesses.city}) = ${d}`);
			conditions.push(sql`(${sql.join(dorpenCondition, sql` OR `)})`);
		}
	}

	// Count
	let totalCount: number;
	if (activeCategoryId) {
		const r = db
			.select({ count: sql<number>`COUNT(DISTINCT ${businesses.id})` })
			.from(businesses)
			.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
			.where(and(...conditions, eq(businessCategories.categoryId, activeCategoryId)))
			.get();
		totalCount = r?.count ?? 0;
	} else {
		const r = db
			.select({ count: sql<number>`COUNT(*)` })
			.from(businesses)
			.where(and(...conditions))
			.get();
		totalCount = r?.count ?? 0;
	}

	const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
	const safePage = Math.min(page, totalPages);
	const offset = (safePage - 1) * PAGE_SIZE;

	// Sorting:
	// - Search with FTS: sort by relevance post-query (FTS returns ranked IDs)
	// - Search without FTS (LIKE fallback): alphabetical
	// - Browse: shared `browseOrderClauses` — IDENTICAL to the server-rendered page,
	//   so infinite-scroll continues exactly where the previous page ended (no
	//   duplicates/skips). See src/lib/bedrijvengids-sort.ts.
	const useFtsSort = zoekterm && ftsRankedIds !== null;
	const orderClauses = useFtsSort
		? [asc(businesses.id)]
		: zoekterm
			? [asc(businesses.name)]
			: browseOrderClauses;

	// Query businesses
	const selectFields = {
		id: businesses.id,
		slug: businesses.slug,
		name: businesses.name,
		shortDescription: businesses.shortDescription,
		city: businesses.city,
		logoUrl: businesses.logoUrl,
		claimedBy: businesses.claimedBy,
		selfRegistered: businesses.selfRegistered,
	};

	let businessRows: {
		id: number;
		slug: string;
		name: string;
		shortDescription: string | null;
		city: string | null;
		logoUrl: string | null;
		claimedBy: number | null;
		selfRegistered: boolean | null;
	}[];

	if (useFtsSort) {
		// For FTS: fetch ALL matching results (already limited to 500 by FTS), sort in JS, then paginate
		if (activeCategoryId) {
			businessRows = db
				.select(selectFields)
				.from(businesses)
				.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
				.where(and(...conditions, eq(businessCategories.categoryId, activeCategoryId)))
				.all();
		} else {
			businessRows = db
				.select(selectFields)
				.from(businesses)
				.where(and(...conditions))
				.all();
		}

		// Sort by FTS relevance rank
		const rankMap = new Map((ftsRankedIds ?? []).map((id, i) => [id, i]));
		businessRows.sort((a, b) => (rankMap.get(a.id) ?? 99999) - (rankMap.get(b.id) ?? 99999));

		// Paginate in JS
		businessRows = businessRows.slice(offset, offset + PAGE_SIZE);
	} else if (activeCategoryId) {
		businessRows = db
			.select(selectFields)
			.from(businesses)
			.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
			.where(and(...conditions, eq(businessCategories.categoryId, activeCategoryId)))
			.orderBy(...orderClauses)
			.limit(PAGE_SIZE)
			.offset(offset)
			.all();
	} else {
		businessRows = db
			.select(selectFields)
			.from(businesses)
			.where(and(...conditions))
			.orderBy(...orderClauses)
			.limit(PAGE_SIZE)
			.offset(offset)
			.all();
	}

	// Fetch categories per business
	const businessIds = businessRows.map((b) => b.id);
	const catRows =
		businessIds.length > 0
			? db
					.select({
						businessId: businessCategories.businessId,
						categoryName: categories.name,
					})
					.from(businessCategories)
					.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
					.where(
						sql`${businessCategories.businessId} IN (${sql.join(
							businessIds.map((id) => sql`${id}`),
							sql`, `,
						)})`,
					)
					.all()
			: [];

	const catsByBusiness = new Map<number, string[]>();
	for (const row of catRows) {
		const existing = catsByBusiness.get(row.businessId) ?? [];
		existing.push(row.categoryName);
		catsByBusiness.set(row.businessId, existing);
	}

	const items = businessRows.map((b) => ({
		name: b.name,
		slug: b.slug,
		shortDescription: b.shortDescription ?? "",
		city: b.city ?? "",
		categories: catsByBusiness.get(b.id) ?? [],
		logoUrl: b.logoUrl ?? undefined,
		isClaimed: !!b.claimedBy || !!b.selfRegistered,
	}));

	return NextResponse.json({ items, totalCount });
}
