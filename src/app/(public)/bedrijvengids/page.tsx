import BackToTop from "@/components/back-to-top";
import BedrijvengidsGrid from "@/components/bedrijvengids-grid";
import Pagination from "@/components/pagination";
import { trackPageView } from "@/lib/analytics";
import { browseOrderClauses } from "@/lib/bedrijvengids-sort";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { businessCategories, businesses, categories } from "@/lib/db/schema";
import { searchBusinessIds } from "@/lib/db/search";
import { getDorpenForCountry, getGemeenten } from "@/lib/gemeenten";
import { and, asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";
import Script from "next/script";

const PAGE_SIZE = 24;

// Title gebruikt `absolute` zodat de layout-template "%s | Ondernemen in de Kempen"
// niet wordt aangeplakt — de brand-suffix duwt het cijfer voorbij de SERP-truncatie en
// verzwakt de "bedrijven [regio]"-intent-match.
export const metadata: Metadata = {
	title: {
		absolute: "Bedrijvengids Kempen — gratis bedrijven in NL en België",
	},
	description:
		"Zoek bedrijven in de Kempen — gratis bedrijvengids met ondernemers in 48 gemeenten in Noord-Brabant en België. Filter op categorie en gemeente.",
	alternates: { canonical: "/bedrijvengids" },
	openGraph: {
		title: "Bedrijvengids Kempen — gratis bedrijven in NL en België",
		description:
			"Zoek bedrijven in de Kempen — gratis bedrijvengids met ondernemers in 48 gemeenten in Noord-Brabant en België. Filter op categorie en gemeente.",
		url: `${SITE_URL}/bedrijvengids`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-bedrijvengids.webp`,
				width: 1200,
				height: 630,
				alt: "Overzicht van de bedrijvengids met lokale ondernemers in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Bedrijvengids Kempen — gratis bedrijven in NL en België",
		description:
			"Zoek bedrijven in de Kempen — gratis bedrijvengids met ondernemers in 48 gemeenten in Noord-Brabant en België. Filter op categorie en gemeente.",
		images: [`${SITE_URL}/uploads/pages/og-bedrijvengids.webp`],
	},
};

interface PageProps {
	searchParams: Promise<{
		zoek?: string;
		categorie?: string;
		gemeente?: string;
		land?: string;
		pagina?: string;
	}>;
}

export default async function BedrijvengidsPage({ searchParams }: PageProps) {
	await trackPageView("/bedrijvengids");
	const params = await searchParams;
	const zoekterm = params.zoek?.trim() ?? "";
	const categorieSlug = params.categorie?.trim() ?? "";
	const gemeenteSlug = params.gemeente?.trim() ?? "";
	const landFilter = (params.land?.trim() ?? "") as "" | "nl" | "be";
	const currentPage = Math.max(1, Number(params.pagina) || 1);

	// Fetch gemeenten for dropdown (grouped by country)
	const allGemeenten = getGemeenten();
	const nlGemeenten = allGemeenten
		.filter((g) => g.country === "NL")
		.map((g) => ({ slug: g.slug, name: g.name }));
	const beGemeenten = allGemeenten
		.filter((g) => g.country === "BE")
		.map((g) => ({ slug: g.slug, name: g.name }));
	const gemeentenList = [...nlGemeenten, ...beGemeenten];

	// Fetch all categories for the filter (with parentId for hierarchy)
	const allCategories = db
		.select({
			id: categories.id,
			slug: categories.slug,
			name: categories.name,
			parentId: categories.parentId,
		})
		.from(categories)
		.orderBy(categories.sortOrder, categories.name)
		.all();

	// Build hierarchical category structure
	const parentCategories = allCategories.filter((c) => c.parentId === null);
	const childCategories = allCategories.filter((c) => c.parentId !== null);
	const childrenByParent = new Map<number, typeof allCategories>();
	for (const child of childCategories) {
		if (child.parentId === null) continue;
		const existing = childrenByParent.get(child.parentId) ?? [];
		existing.push(child);
		childrenByParent.set(child.parentId, existing);
	}

	// Build conditions
	const conditions = [eq(businesses.status, "active")];

	// FTS5 search: get matching IDs
	let ftsIds: number[] | null = null;
	if (zoekterm) {
		ftsIds = searchBusinessIds(zoekterm);
		if (ftsIds !== null && ftsIds.length > 0) {
			conditions.push(
				sql`${businesses.id} IN (${sql.join(
					ftsIds.map((id) => sql`${id}`),
					sql`, `,
				)})`,
			);
		} else if (ftsIds !== null && ftsIds.length === 0) {
			// FTS returned no results
			conditions.push(sql`0 = 1`);
		} else {
			// FTS not available, fallback to LIKE
			conditions.push(
				sql`(${businesses.name} LIKE ${`%${zoekterm}%`} OR ${businesses.shortDescription} LIKE ${`%${zoekterm}%`} OR ${businesses.city} LIKE ${`%${zoekterm}%`})`,
			);
		}
	}

	// If category filter is active, get the category ID first
	let activeCategory: { id: number; slug: string; name: string } | undefined;
	if (categorieSlug) {
		activeCategory = db
			.select({
				id: categories.id,
				slug: categories.slug,
				name: categories.name,
			})
			.from(categories)
			.where(eq(categories.slug, categorieSlug))
			.get();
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

	// Country filter (only when no gemeente is selected — gemeente already implies country)
	if (landFilter && !gemeenteSlug) {
		const country = landFilter === "nl" ? "NL" : "BE";
		const dorpen = getDorpenForCountry(country);
		if (dorpen.length > 0) {
			const dorpenCondition = dorpen.map((d) => sql`LOWER(${businesses.city}) = ${d}`);
			conditions.push(sql`(${sql.join(dorpenCondition, sql` OR `)})`);
		}
	}

	// Count total results
	let totalCount: number;
	if (activeCategory) {
		const countResult = db
			.select({
				count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
			})
			.from(businesses)
			.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
			.where(and(...conditions, eq(businessCategories.categoryId, activeCategory.id)))
			.get();
		totalCount = countResult?.count ?? 0;
	} else {
		const countResult = db
			.select({ count: sql<number>`COUNT(*)` })
			.from(businesses)
			.where(and(...conditions))
			.get();
		totalCount = countResult?.count ?? 0;
	}

	// Pagination calculations
	const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
	const safePage = Math.min(currentPage, totalPages);
	const offset = (safePage - 1) * PAGE_SIZE;

	// Query current page of businesses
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

	// When searching, use alphabetical order (FTS already ranks by relevance);
	// when browsing/filtering, use richness score to surface complete profiles
	const orderClauses = zoekterm ? [asc(businesses.name)] : browseOrderClauses;

	if (activeCategory) {
		businessRows = db
			.select({
				id: businesses.id,
				slug: businesses.slug,
				name: businesses.name,
				shortDescription: businesses.shortDescription,
				city: businesses.city,
				logoUrl: businesses.logoUrl,
				claimedBy: businesses.claimedBy,
				selfRegistered: businesses.selfRegistered,
			})
			.from(businesses)
			.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
			.where(and(...conditions, eq(businessCategories.categoryId, activeCategory.id)))
			.orderBy(...orderClauses)
			.limit(PAGE_SIZE)
			.offset(offset)
			.all();
	} else {
		businessRows = db
			.select({
				id: businesses.id,
				slug: businesses.slug,
				name: businesses.name,
				shortDescription: businesses.shortDescription,
				city: businesses.city,
				logoUrl: businesses.logoUrl,
				claimedBy: businesses.claimedBy,
				selfRegistered: businesses.selfRegistered,
			})
			.from(businesses)
			.where(and(...conditions))
			.orderBy(...orderClauses)
			.limit(PAGE_SIZE)
			.offset(offset)
			.all();
	}

	// Fetch categories for each business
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

	// Group categories by business ID
	const catsByBusiness = new Map<number, string[]>();
	for (const row of catRows) {
		const existing = catsByBusiness.get(row.businessId) ?? [];
		existing.push(row.categoryName);
		catsByBusiness.set(row.businessId, existing);
	}

	// Build card data
	const businessCards = businessRows.map((b) => ({
		name: b.name,
		slug: b.slug,
		shortDescription: b.shortDescription ?? "",
		city: b.city ?? "",
		categories: catsByBusiness.get(b.id) ?? [],
		logoUrl: b.logoUrl ?? undefined,
		isClaimed: !!b.claimedBy || !!b.selfRegistered,
	}));

	const hasFilters = zoekterm || activeCategory || gemeenteSlug || landFilter;

	// Helper to build filter URL preserving other filters when removing one
	function buildFilterUrl(overrides: {
		zoek?: string;
		categorie?: string;
		gemeente?: string;
		land?: string;
	}): string {
		const p = new URLSearchParams();
		const z = overrides.zoek !== undefined ? overrides.zoek : zoekterm;
		const c = overrides.categorie !== undefined ? overrides.categorie : categorieSlug;
		const g = overrides.gemeente !== undefined ? overrides.gemeente : gemeenteSlug;
		const l = overrides.land !== undefined ? overrides.land : landFilter;
		if (z) p.set("zoek", z);
		if (c) p.set("categorie", c);
		if (g) p.set("gemeente", g);
		if (l) p.set("land", l);
		const qs = p.toString();
		return qs ? `/bedrijvengids?${qs}` : "/bedrijvengids";
	}

	// Build API fetch URL for infinite scroll
	const fetchUrlParams = new URLSearchParams();
	if (zoekterm) fetchUrlParams.set("zoek", zoekterm);
	if (categorieSlug) fetchUrlParams.set("categorie", categorieSlug);
	if (gemeenteSlug) fetchUrlParams.set("gemeente", gemeenteSlug);
	if (landFilter) fetchUrlParams.set("land", landFilter);
	const fetchUrl = `/api/bedrijvengids${fetchUrlParams.toString() ? `?${fetchUrlParams}` : ""}`;

	const itemListSchema = {
		"@context": "https://schema.org",
		"@type": "ItemList",
		itemListElement: businessCards.map((b, i) => ({
			"@type": "ListItem",
			position: offset + i + 1,
			url: `${SITE_URL}/bedrijvengids/${b.slug}`,
			name: b.name,
		})),
	};

	// Build search params for pagination links (preserve filters, exclude pagina)
	const paginationSearchParams: Record<string, string> = {};
	if (zoekterm) paginationSearchParams.zoek = zoekterm;
	if (categorieSlug) paginationSearchParams.categorie = categorieSlug;
	if (gemeenteSlug) paginationSearchParams.gemeente = gemeenteSlug;
	if (landFilter) paginationSearchParams.land = landFilter;

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{businessCards.length > 0 && (
				<Script
					id="itemlist-schema"
					type="application/ld+json"
					dangerouslySetInnerHTML={{
						__html: JSON.stringify(itemListSchema),
					}}
				/>
			)}

			{/* Breadcrumbs */}
			<nav aria-label="Breadcrumb" className="mb-6">
				<ol className="flex items-center gap-1.5 text-sm text-gray-400">
					<li>
						<Link href="/" className="hover:text-gray-600">
							Home
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li className="text-gray-900">Bedrijvengids</li>
				</ol>
			</nav>

			{/* Page header */}
			<div className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">
					Bedrijven zoeken in de Kempen
				</h1>
				<p className="mt-2 text-gray-600">
					Gratis bedrijvengids met ondernemers in Noord-Brabant en de Belgische Kempen — filter op
					categorie, gemeente of land.
				</p>
			</div>

			{/* Country filter chips */}
			<div className="mb-4 flex items-center gap-2">
				<span className="text-xs text-gray-500">Regio:</span>
				{[
					{ value: "", label: "Hele Kempen" },
					{ value: "nl", label: "Nederland" },
					{ value: "be", label: "België" },
				].map((option) => (
					<Link
						key={option.value}
						href={buildFilterUrl({
							land: option.value,
							gemeente: option.value ? gemeenteSlug : "",
						})}
						className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
							landFilter === option.value
								? "border-gray-900 bg-gray-900 text-white"
								: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
						}`}
					>
						{option.label}
					</Link>
				))}
			</div>

			{/* Unified search and filter bar */}
			<form action="/bedrijvengids" method="GET" className="mb-8">
				{landFilter && <input type="hidden" name="land" value={landFilter} />}
				<div className="flex flex-col gap-3 sm:flex-row sm:items-end">
					{/* Search input */}
					<div className="relative flex-1">
						<svg
							aria-hidden="true"
							className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
							/>
						</svg>
						<input
							type="text"
							name="zoek"
							aria-label="Zoek bedrijven op naam, beschrijving of activiteit"
							defaultValue={zoekterm}
							placeholder="Zoek op naam, beschrijving of activiteit..."
							className="w-full rounded-lg border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
						/>
					</div>

					{/* Category dropdown */}
					<select
						name="categorie"
						aria-label="Filter op categorie"
						defaultValue={categorieSlug}
						className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
					>
						<option value="">Alle categorieen</option>
						{parentCategories.map((parent) => {
							const children = childrenByParent.get(parent.id);
							if (children && children.length > 0) {
								return (
									<optgroup key={parent.id} label={parent.name}>
										<option value={parent.slug}>{parent.name} (alles)</option>
										{children.map((child) => (
											<option key={child.id} value={child.slug}>
												{child.name}
											</option>
										))}
									</optgroup>
								);
							}
							return (
								<option key={parent.id} value={parent.slug}>
									{parent.name}
								</option>
							);
						})}
					</select>

					{/* Gemeente dropdown — filtered by land selection */}
					<select
						name="gemeente"
						aria-label="Filter op gemeente"
						defaultValue={gemeenteSlug}
						className="rounded-lg border border-gray-200 bg-white px-4 py-2.5 text-sm text-gray-900 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400"
					>
						<option value="">Alle gemeenten</option>
						{landFilter === "nl" ? (
							nlGemeenten.map((g) => (
								<option key={g.slug} value={g.slug}>
									{g.name}
								</option>
							))
						) : landFilter === "be" ? (
							beGemeenten.map((g) => (
								<option key={g.slug} value={g.slug}>
									{g.name}
								</option>
							))
						) : (
							<>
								<optgroup label="Nederland">
									{nlGemeenten.map((g) => (
										<option key={g.slug} value={g.slug}>
											{g.name}
										</option>
									))}
								</optgroup>
								<optgroup label="België">
									{beGemeenten.map((g) => (
										<option key={g.slug} value={g.slug}>
											{g.name}
										</option>
									))}
								</optgroup>
							</>
						)}
					</select>

					{/* Submit button */}
					<button
						type="submit"
						className="rounded-lg bg-gray-900 px-6 py-2.5 text-sm font-medium text-white hover:bg-gray-800"
					>
						Zoeken
					</button>
				</div>
			</form>

			{/* Active filters and result count */}
			<div className="mb-6 flex flex-wrap items-center gap-3">
				<p className="text-sm text-gray-600">
					<span className="font-medium text-gray-900">{totalCount}</span>{" "}
					{totalCount === 1 ? "bedrijf" : "bedrijven"} gevonden
				</p>

				{hasFilters && (
					<>
						{zoekterm && (
							<span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
								Zoekterm: &quot;{zoekterm}&quot;
								<Link
									href={buildFilterUrl({
										zoek: undefined,
									})}
									className="ml-1 text-gray-400 hover:text-gray-600"
									aria-label="Zoekterm verwijderen"
								>
									<svg
										aria-hidden="true"
										className="h-3.5 w-3.5"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</Link>
							</span>
						)}
						{activeCategory && (
							<span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
								Categorie: {activeCategory.name}
								<Link
									href={buildFilterUrl({
										categorie: undefined,
									})}
									className="ml-1 text-gray-400 hover:text-gray-600"
									aria-label="Categoriefilter verwijderen"
								>
									<svg
										aria-hidden="true"
										className="h-3.5 w-3.5"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</Link>
							</span>
						)}
						{gemeenteSlug && (
							<span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
								Gemeente: {gemeentenList.find((g) => g.slug === gemeenteSlug)?.name ?? gemeenteSlug}
								<Link
									href={buildFilterUrl({
										gemeente: undefined,
									})}
									className="ml-1 text-gray-400 hover:text-gray-600"
									aria-label="Gemeentefilter verwijderen"
								>
									<svg
										aria-hidden="true"
										className="h-3.5 w-3.5"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</Link>
							</span>
						)}
						{landFilter && (
							<span className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-3 py-1 text-xs text-gray-700">
								Land: {landFilter === "nl" ? "Nederland" : "België"}
								<Link
									href={buildFilterUrl({ land: "" })}
									className="ml-1 text-gray-400 hover:text-gray-600"
									aria-label="Landfilter verwijderen"
								>
									<svg
										aria-hidden="true"
										className="h-3.5 w-3.5"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
									</svg>
								</Link>
							</span>
						)}
						{/* Clear all filters link - show when 2+ filters are active */}
						{[zoekterm, activeCategory, gemeenteSlug, landFilter].filter(Boolean).length > 1 && (
							<Link
								href="/bedrijvengids"
								className="text-xs font-medium text-gray-500 underline underline-offset-2 hover:text-gray-700"
							>
								Wis alle filters
							</Link>
						)}
					</>
				)}
			</div>

			{/* Business grid with infinite scroll */}
			{businessCards.length > 0 ? (
				<BedrijvengidsGrid
					key={`${zoekterm}-${categorieSlug}-${gemeenteSlug}-${landFilter}-${safePage}`}
					initialItems={businessCards}
					totalCount={totalCount}
					pageSize={PAGE_SIZE}
					fetchUrl={fetchUrl}
					startPage={safePage}
				/>
			) : (
				<div className="rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
					<svg
						aria-hidden="true"
						className="mx-auto h-12 w-12 text-gray-300"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
						/>
					</svg>
					<h3 className="mt-4 text-sm font-semibold text-gray-900">Geen bedrijven gevonden</h3>
					<p className="mt-1 text-sm text-gray-500">Probeer een andere zoekterm of categorie.</p>
					{hasFilters && (
						<Link
							href="/bedrijvengids"
							className="mt-4 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							Alle filters wissen
						</Link>
					)}
				</div>
			)}

			{/* HTML pagination for SEO crawlability */}
			<Pagination
				currentPage={safePage}
				totalPages={totalPages}
				basePath="/bedrijvengids"
				searchParams={paginationSearchParams}
			/>

			<BackToTop />
		</div>
	);
}
