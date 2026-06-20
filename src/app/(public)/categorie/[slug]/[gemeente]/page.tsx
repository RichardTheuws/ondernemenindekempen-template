import BackToTop from "@/components/back-to-top";
import BedrijvengidsGrid from "@/components/bedrijvengids-grid";
import GemeenteContextCard from "@/components/gemeente-context-card";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import {
	buildCatGemeenteCollectionPageSchema,
	buildCatGemeenteDescription,
	buildCatGemeenteTitle,
} from "@/lib/category-gemeente-helpers";
import { getCategoryIconUrl } from "@/lib/category-icons";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db } from "@/lib/db";
import { sqlite } from "@/lib/db";
import { businessCategories, businesses, categories } from "@/lib/db/schema";
import { getGemeenteBySlug, getGemeenten } from "@/lib/gemeenten";
import { eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

// trackPageView() leest headers() — page mag dus niet statisch geprerendert
// worden anders DYNAMIC_SERVER_USAGE → 500.
export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;
// MIN_BUSINESSES = 5 → publish-drempel (renderbare combo-pagina)
// MIN_INDEXABLE  = 10 → sitemap + index-drempel (anders noindex,follow)
// Zie docs/seo/2026-04-25/05-local-seo-en-entity-strategy.md §2.1
const MIN_BUSINESSES = 5;
const MIN_INDEXABLE = 10;
// Snippet-budgets gelijk aan /regio/[gemeente] — zie comment daar.
const TITLE_MAX_LENGTH = 60;
const DESCRIPTION_MAX_LENGTH = 155;

interface PageProps {
	params: Promise<{ slug: string; gemeente: string }>;
}

function getCategory(slug: string) {
	return db.select().from(categories).where(eq(categories.slug, slug)).get();
}

function getParentCategory(parentId: number | null) {
	if (!parentId) return undefined;
	return db
		.select({ slug: categories.slug, name: categories.name })
		.from(categories)
		.where(eq(categories.id, parentId))
		.get();
}

function cityInDorpen(dorpen: string[]) {
	const conditions = dorpen.map((d) => sql`LOWER(${businesses.city}) = ${d.toLowerCase()}`);
	return sql.join(conditions, sql` OR `);
}

export async function generateStaticParams() {
	// Use raw SQL for performance — match business city to gemeente dorpen JSON array
	const gemeenten = getGemeenten();

	// Build a city-to-gemeente-slug lookup
	const cityToGemeente = new Map<string, string>();
	for (const g of gemeenten) {
		for (const dorp of g.dorpen) {
			cityToGemeente.set(dorp.toLowerCase(), g.slug);
		}
	}

	// Query all active business+category combinations with city
	const rows = sqlite
		.prepare(
			`SELECT c.slug AS category_slug, LOWER(b.city) AS city_lower
       FROM business_categories bc
       JOIN businesses b ON bc.business_id = b.id
       JOIN categories c ON bc.category_id = c.id
       WHERE b.status = 'active' AND b.city IS NOT NULL AND b.city != ''`,
		)
		.all() as { category_slug: string; city_lower: string }[];

	// Count per category+gemeente combination
	const countMap = new Map<string, number>();
	for (const row of rows) {
		const gemeenteSlug = cityToGemeente.get(row.city_lower);
		if (!gemeenteSlug) continue;
		const key = `${row.category_slug}::${gemeenteSlug}`;
		countMap.set(key, (countMap.get(key) ?? 0) + 1);
	}

	// Filter to combinations with MIN_BUSINESSES or more
	const params: { slug: string; gemeente: string }[] = [];
	for (const [key, count] of countMap) {
		if (count >= MIN_BUSINESSES) {
			const [slug, gemeente] = key.split("::");
			params.push({ slug, gemeente });
		}
	}

	return params;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug, gemeente: gemeenteSlug } = await params;

	const category = getCategory(slug);
	const gemeente = getGemeenteBySlug(gemeenteSlug);

	if (!category || !gemeente) {
		notFound();
	}

	const dorpenCondition = cityInDorpen(gemeente.dorpen);
	const countResult = db
		.select({ count: sql<number>`COUNT(DISTINCT ${businesses.id})` })
		.from(businesses)
		.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
		.where(
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND (${dorpenCondition})`,
		)
		.get();

	const count = countResult?.count ?? 0;

	// Intent-matching title: "X in Y — N bedrijven". GSC-data (18 mei 2026) toont
	// combo-pages al op pos 8-12 — title-rewrite met count is bewezen 5-15× CTR.
	// `title: { absolute: ... }` skipt layout-template-suffix want patroon brandt
	// de pagina al, anders krijg je dubbele " | Ondernemen in de Kempen".
	const title = buildCatGemeenteTitle(category.name, gemeente.name, count, TITLE_MAX_LENGTH);
	const description = buildCatGemeenteDescription(
		category.name,
		gemeente.name,
		count,
		DESCRIPTION_MAX_LENGTH,
	);

	// Combos onder MIN_INDEXABLE blijven bereikbaar maar noindex,follow — link-equity blijft,
	// thin-content-risico verdwijnt. Zie rapport 05 §2.1.
	const robots =
		count < MIN_INDEXABLE
			? { index: false, follow: true, nocache: false }
			: { index: true, follow: true };

	return {
		title: { absolute: title },
		description,
		robots,
		alternates: hreflangAlternates(`/categorie/${slug}/${gemeenteSlug}`),
		openGraph: {
			title,
			description,
			url: `${SITE_URL}/categorie/${slug}/${gemeenteSlug}`,
		},
	};
}

export default async function CategoryGemeentePage({ params }: PageProps) {
	const { slug, gemeente: gemeenteSlug } = await params;

	const category = getCategory(slug);
	if (!category) {
		notFound();
	}

	const gemeente = getGemeenteBySlug(gemeenteSlug);
	if (!gemeente) {
		notFound();
	}

	await trackPageView(`/categorie/${slug}/${gemeenteSlug}`);

	const dorpenCondition = cityInDorpen(gemeente.dorpen);

	// Total count for this category+gemeente combination
	const countResult = db
		.select({ count: sql<number>`COUNT(DISTINCT ${businesses.id})` })
		.from(businesses)
		.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
		.where(
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND (${dorpenCondition})`,
		)
		.get();

	const totalCount = countResult?.count ?? 0;

	if (totalCount < MIN_BUSINESSES) {
		notFound();
	}

	const parent = getParentCategory(category.parentId);

	// First page of businesses
	const businessRows = db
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
		.where(
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND (${dorpenCondition})`,
		)
		.orderBy(businesses.name)
		.limit(PAGE_SIZE)
		.all();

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

	const catsByBusiness = new Map<number, string[]>();
	for (const row of catRows) {
		const existing = catsByBusiness.get(row.businessId) ?? [];
		existing.push(row.categoryName);
		catsByBusiness.set(row.businessId, existing);
	}

	const businessCards = businessRows.map((b) => ({
		name: b.name,
		slug: b.slug,
		shortDescription: b.shortDescription ?? "",
		city: b.city ?? "",
		categories: catsByBusiness.get(b.id) ?? [],
		logoUrl: b.logoUrl ?? undefined,
		isClaimed: !!b.claimedBy || !!b.selfRegistered,
	}));

	// Cross-links: other categories in this gemeente (top 5)
	const otherCategoriesRows = sqlite
		.prepare(
			`SELECT c.slug, c.name, COUNT(DISTINCT b.id) AS cnt
       FROM business_categories bc
       JOIN businesses b ON bc.business_id = b.id
       JOIN categories c ON bc.category_id = c.id
       WHERE b.status = 'active'
         AND c.id != ?
         AND (${gemeente.dorpen.map(() => "LOWER(b.city) = ?").join(" OR ")})
       GROUP BY c.id
       HAVING cnt >= ?
       ORDER BY cnt DESC
       LIMIT 5`,
		)
		.all(category.id, ...gemeente.dorpen.map((d) => d.toLowerCase()), MIN_BUSINESSES) as {
		slug: string;
		name: string;
		cnt: number;
	}[];

	// Cross-links: same category in other gemeenten (top 5)
	const allGemeenten = getGemeenten();
	const categoryInOtherGemeenten: {
		slug: string;
		name: string;
		count: number;
	}[] = [];

	for (const g of allGemeenten) {
		if (g.slug === gemeenteSlug) continue;

		const gDorpenCondition = cityInDorpen(g.dorpen);
		const r = db
			.select({ count: sql<number>`COUNT(DISTINCT ${businesses.id})` })
			.from(businesses)
			.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
			.where(
				sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND (${gDorpenCondition})`,
			)
			.get();

		const count = r?.count ?? 0;
		if (count >= MIN_BUSINESSES) {
			categoryInOtherGemeenten.push({
				slug: g.slug,
				name: g.name,
				count,
			});
		}
	}

	// Sort by count descending, take top 5
	categoryInOtherGemeenten.sort((a, b) => b.count - a.count);
	const topOtherGemeenten = categoryInOtherGemeenten.slice(0, 5);

	// Breadcrumbs
	const breadcrumbItems = [
		{ name: "Home", url: "/" },
		{ name: "Bedrijvengids", url: "/bedrijvengids" },
		...(parent ? [{ name: parent.name, url: `/categorie/${parent.slug}` }] : []),
		{ name: category.name, url: `/categorie/${slug}` },
		{ name: gemeente.name },
	];
	const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbItems);

	// CollectionPage structured data wrapping the ItemList. about[] verbindt de pagina
	// expliciet aan de Place + Thing entities, wat entity-disambiguation in zoekresultaten
	// versterkt. Zie rapport 05 §4.3. Pure helper in category-gemeente-helpers.ts.
	const collectionPageSchema = buildCatGemeenteCollectionPageSchema({
		categoryName: category.name,
		gemeenteName: gemeente.name,
		categorySlug: slug,
		gemeenteSlug,
		count: totalCount,
		siteUrl: SITE_URL,
		businesses: businessCards.map((b) => ({ slug: b.slug, name: b.name })),
	});

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				id={`breadcrumb-schema-${slug}-${gemeenteSlug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
			<script
				id={`collectionpage-schema-${slug}-${gemeenteSlug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPageSchema) }}
			/>

			{/* Breadcrumb */}
			<nav aria-label="Breadcrumb" className="mb-8">
				<ol className="flex flex-wrap items-center gap-2 text-sm text-gray-500">
					<li>
						<Link href="/" className="hover:text-gray-700">
							Home
						</Link>
					</li>
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li>
						<Link href="/bedrijvengids" className="hover:text-gray-700">
							Bedrijvengids
						</Link>
					</li>
					{parent && (
						<>
							<li>
								<svg
									aria-hidden="true"
									className="h-4 w-4"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M8.25 4.5l7.5 7.5-7.5 7.5"
									/>
								</svg>
							</li>
							<li>
								<Link href={`/categorie/${parent.slug}`} className="hover:text-gray-700">
									{parent.name}
								</Link>
							</li>
						</>
					)}
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li>
						<Link href={`/categorie/${slug}`} className="hover:text-gray-700">
							{category.name}
						</Link>
					</li>
					<li>
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</li>
					<li className="font-medium text-gray-900">{gemeente.name}</li>
				</ol>
			</nav>

			{/* Header */}
			<div className="mb-8">
				<div className="flex items-center gap-4">
					{(() => {
						const iconUrl = getCategoryIconUrl(slug, parent?.slug);
						return iconUrl ? (
							<Image
								src={iconUrl}
								alt=""
								width={56}
								height={56}
								className="h-14 w-14 shrink-0 rounded-lg object-cover"
							/>
						) : null;
					})()}
					<div>
						<h1 className="text-3xl font-bold tracking-tight text-gray-900">
							{category.name} in {gemeente.name} — bedrijvengids
						</h1>
						{/* Citation-perfect openings-alinea (40-60 woorden) — zie rapport 05 §5.2C.
						    Bevat zowel een link naar de hoofdcategorie (/categorie/{slug}) als de
						    gemeente-overview (/regio/{gemeenteSlug}) zodat zoekmachines de
						    entity-relaties expliciet zien én bezoekers door kunnen klikken. */}
						<p className="mt-3 max-w-3xl text-gray-700">
							In {gemeente.name} {totalCount === 1 ? "staat" : "staan"} {totalCount}{" "}
							{category.name.toLowerCase()} {totalCount === 1 ? "bedrijf" : "bedrijven"}{" "}
							geregistreerd in onze bedrijvengids. Hieronder{" "}
							{totalCount === 1 ? "vind je het bedrijf" : "vind je hun"} contactgegevens, adressen
							en specialisaties. Bekijk ook{" "}
							<Link
								href={`/categorie/${slug}`}
								className="text-blue-700 underline-offset-2 hover:underline"
							>
								alle {category.name.toLowerCase()}-bedrijven in de Kempen
							</Link>{" "}
							of{" "}
							<Link
								href={`/regio/${gemeenteSlug}`}
								className="text-blue-700 underline-offset-2 hover:underline"
							>
								alle bedrijven in {gemeente.name}
							</Link>
							. {gemeente.name} maakt deel uit van de{" "}
							{gemeente.country === "NL" ? "Nederlandse" : "Belgische"} Kempen.
						</p>
					</div>
				</div>
			</div>

			{/* Gemeente-context-blok: korte intro + sterke sectoren + link naar /regio */}
			<GemeenteContextCard gemeente={gemeente} />

			{/* Business grid */}
			<BedrijvengidsGrid
				initialItems={businessCards}
				totalCount={totalCount}
				pageSize={PAGE_SIZE}
				fetchUrl={`/api/bedrijvengids?categorie=${slug}&gemeente=${gemeenteSlug}`}
			/>

			{/* Cross-links */}
			{(otherCategoriesRows.length > 0 || topOtherGemeenten.length > 0) && (
				<div className="mt-16 border-t border-gray-200 pt-10">
					<div className="grid gap-10 md:grid-cols-2">
						{/* Other categories in this gemeente */}
						{otherCategoriesRows.length > 0 && (
							<div>
								<h2 className="mb-4 text-lg font-semibold text-gray-900">
									Andere categorieën in {gemeente.name}
								</h2>
								<ul className="space-y-2">
									{otherCategoriesRows.map((cat) => (
										<li key={cat.slug}>
											<Link
												href={`/categorie/${cat.slug}/${gemeenteSlug}`}
												className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm transition-all hover:border-gray-300 hover:shadow-sm"
											>
												<span className="font-medium text-gray-700">{cat.name}</span>
												<span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
													{cat.cnt}
												</span>
											</Link>
										</li>
									))}
								</ul>
							</div>
						)}

						{/* Same category in other gemeenten */}
						{topOtherGemeenten.length > 0 && (
							<div>
								<h2 className="mb-4 text-lg font-semibold text-gray-900">
									{category.name} in andere gemeenten
								</h2>
								<ul className="space-y-2">
									{topOtherGemeenten.map((g) => (
										<li key={g.slug}>
											<Link
												href={`/categorie/${slug}/${g.slug}`}
												className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm transition-all hover:border-gray-300 hover:shadow-sm"
											>
												<span className="font-medium text-gray-700">{g.name}</span>
												<span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
													{g.count}
												</span>
											</Link>
										</li>
									))}
								</ul>
							</div>
						)}
					</div>
				</div>
			)}

			<BackToTop />
		</div>
	);
}
