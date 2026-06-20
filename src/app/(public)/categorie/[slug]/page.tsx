import BackToTop from "@/components/back-to-top";
import BedrijvengidsGrid from "@/components/bedrijvengids-grid";
import Pagination from "@/components/pagination";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { getCategoryIconUrl } from "@/lib/category-icons";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db } from "@/lib/db";
import { businessCategories, businesses, categories } from "@/lib/db/schema";
import { buildCityToGemeenteMap, getGemeenten } from "@/lib/gemeenten";
import { truncate } from "@/lib/regio-content";
import { buildCategoryCollectionSchema } from "@/lib/schemas";
import { asc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

// trackPageView() leest headers() — page mag dus niet statisch geprerendert
// worden anders DYNAMIC_SERVER_USAGE → 500 op /categorie/[slug].
export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;
// Maximaal aantal tekens voor de <title> tag (Google snippet ~60 tekens)
const TITLE_MAX_LENGTH = 60;
// Maximaal aantal tekens voor de meta-description (Google snippet ~155 tekens)
const DESCRIPTION_MAX_LENGTH = 155;
// Maximaal aantal subcategorie-namen dat we in de description noemen
const DESCRIPTION_SUBCAT_LIMIT = 3;

// Richness score: claimed profiles first, then profiles with more data
const richnessScore = sql`(CASE WHEN ${businesses.claimedBy} IS NOT NULL THEN 4 ELSE 0 END) + (CASE WHEN ${businesses.longDescription} IS NOT NULL AND ${businesses.longDescription} != '' THEN 3 ELSE 0 END) + (CASE WHEN ${businesses.logoUrl} IS NOT NULL AND ${businesses.logoUrl} != '' THEN 2 ELSE 0 END) + (CASE WHEN ${businesses.website} IS NOT NULL AND ${businesses.website} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.email} IS NOT NULL AND ${businesses.email} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.phone} IS NOT NULL AND ${businesses.phone} != '' THEN 1 ELSE 0 END)`;

interface PageProps {
	params: Promise<{ slug: string }>;
	searchParams: Promise<{ pagina?: string }>;
}

function getCategory(slug: string) {
	return db.select().from(categories).where(eq(categories.slug, slug)).get();
}

function getSubCategories(parentId: number) {
	return db
		.select({
			id: categories.id,
			slug: categories.slug,
			name: categories.name,
		})
		.from(categories)
		.where(eq(categories.parentId, parentId))
		.orderBy(categories.sortOrder, categories.name)
		.all();
}

function getParentCategory(parentId: number | null) {
	if (!parentId) return undefined;
	return db
		.select({ slug: categories.slug, name: categories.name })
		.from(categories)
		.where(eq(categories.id, parentId))
		.get();
}

export async function generateStaticParams() {
	const rows = db.select({ slug: categories.slug }).from(categories).all();
	return rows.map((row) => ({ slug: row.slug }));
}

/**
 * Build the <title> tag voor /categorie/[slug]. Pure helper — gedupliceerd in
 * metadata.test.ts voor unit-coverage (Next.js page-files mogen geen extra
 * named exports hebben, anders breekt de Next-types-codegen). Patroon match't
 * de winnende intent "bedrijven {categorie}" / "{categorie} bedrijven" met
 * region-suffix "in de Kempen". Houdt max-length onder TITLE_MAX_LENGTH met
 * progressive fallback à la regio-helper.
 */
function buildCategorieTitle(categoryName: string, count: number, maxLength: number): string {
	const full =
		count > 0
			? `Bedrijven in ${categoryName} in de Kempen — ${count} ondernemers`
			: `Bedrijven in ${categoryName} — bedrijvengids voor de Kempen`;
	if (full.length <= maxLength) return full;
	if (count > 0) {
		const compact = `Bedrijven in ${categoryName} · ${count} ondernemers`;
		if (compact.length <= maxLength) return compact;
	}
	return truncate(`Bedrijven in ${categoryName}`, maxLength);
}

/**
 * Build the <meta name="description"> voor /categorie/[slug]. Pure helper —
 * gedupliceerd in metadata.test.ts. Bouwt op count + top-subcategorieën; voegt
 * "vind contactgegevens en website" toe als value-prop (matcht commerciële
 * intent uit GSC-analyse: gebruikers zoeken contactgegevens, niet algemene
 * info-pages).
 */
function buildCategorieDescription(
	categoryName: string,
	count: number,
	subcategoryNames: string[],
	maxLength: number,
): string {
	const subList = subcategoryNames.slice(0, DESCRIPTION_SUBCAT_LIMIT).join(", ");
	const full =
		count > 0 && subList
			? `Overzicht van ${count} bedrijven in ${categoryName} in de Kempen: ${subList}. Gratis bedrijvengids — vind contactgegevens en website.`
			: count > 0
				? `Overzicht van ${count} bedrijven in de Kempen-categorie ${categoryName}. Gratis bedrijvengids — vind contactgegevens en website.`
				: `Bedrijven in ${categoryName} in de Kempen. Gratis bedrijvengids — vind contactgegevens en website voor lokale ondernemers.`;
	return truncate(full, maxLength);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const category = getCategory(slug);

	if (!category) {
		notFound();
	}

	// Verbeter title/description met DB-counts en subcategorie-namen.
	// Pos 46 in GSC voor /categorie/zakelijke-... → page heeft te weinig
	// unieke waarde. Title + description per categorie uniek dankzij {count}
	// + top-3 subcategorienamen uit DB.
	let count = 0;
	let subcategoryNames: string[] = [];
	try {
		const countResult = db
			.select({ count: sql<number>`COUNT(DISTINCT ${businesses.id})` })
			.from(businessCategories)
			.innerJoin(businesses, eq(businesses.id, businessCategories.businessId))
			.where(
				sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active'`,
			)
			.get();
		count = countResult?.count ?? 0;

		const subRows = db
			.select({ name: categories.name })
			.from(categories)
			.where(eq(categories.parentId, category.id))
			.orderBy(categories.sortOrder, categories.name)
			.all();
		subcategoryNames = subRows.map((r) => r.name);
	} catch {
		// fallback to basic metadata if DB unavailable
	}

	const title = buildCategorieTitle(category.name, count, TITLE_MAX_LENGTH);
	const description = buildCategorieDescription(
		category.name,
		count,
		subcategoryNames,
		DESCRIPTION_MAX_LENGTH,
	);

	return {
		// Absolute title: skip layout-template (" | Ondernemen in de Kempen") —
		// title brandt al de pagina met "in de Kempen", dubbele brand-suffix
		// schaadt CTR.
		title: { absolute: title },
		description,
		alternates: hreflangAlternates(`/categorie/${slug}`),
		robots: { index: true, follow: true },
		openGraph: {
			title,
			description,
			url: `${SITE_URL}/categorie/${slug}`,
			type: "website",
			siteName: "Ondernemen in de Kempen",
			locale: "nl_NL",
			images: [
				{
					url: `${SITE_URL}/uploads/pages/og-categorie.webp`,
					width: 1200,
					height: 630,
					alt: `Bedrijven in de categorie ${category.name} in de Kempen`,
				},
			],
		},
		twitter: {
			card: "summary_large_image",
			title,
			description,
			images: [`${SITE_URL}/uploads/pages/og-categorie.webp`],
		},
	};
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
	const { slug } = await params;
	if (!/^[a-z0-9-]+$/.test(slug)) notFound();

	const queryParams = await searchParams;
	const currentPage = Math.max(1, Number(queryParams.pagina) || 1);

	const category = getCategory(slug);
	if (!category) {
		notFound();
	}

	await trackPageView(`/categorie/${slug}`);

	const parent = getParentCategory(category.parentId);
	const subCategories = getSubCategories(category.id);

	// Batch count: all subcategory IDs + this category in one query
	const allCategoryIds = [category.id, ...subCategories.map((s) => s.id)];
	const countRows = db
		.select({
			categoryId: businessCategories.categoryId,
			count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
		})
		.from(businessCategories)
		.innerJoin(businesses, eq(businesses.id, businessCategories.businessId))
		.where(
			sql`${businessCategories.categoryId} IN (${sql.join(
				allCategoryIds.map((id) => sql`${id}`),
				sql`, `,
			)}) AND ${businesses.status} = 'active'`,
		)
		.groupBy(businessCategories.categoryId)
		.all();

	const countMap = new Map(countRows.map((r) => [r.categoryId, r.count]));

	const subCatsWithCount = subCategories.map((sub) => ({
		...sub,
		count: countMap.get(sub.id) ?? 0,
	}));

	// Total businesses in this category
	const totalCount = countMap.get(category.id) ?? 0;

	// Pagination calculations
	const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
	const safePage = Math.min(currentPage, totalPages);
	const offset = (safePage - 1) * PAGE_SIZE;

	// Get current page of businesses in this category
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
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active'`,
		)
		.orderBy(sql`${richnessScore} DESC`, asc(businesses.name))
		.limit(PAGE_SIZE)
		.offset(offset)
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

	// Hoeveel unieke gemeenten hebben bedrijven in deze categorie? Geeft de intro
	// een per-categorie-unieke geo-context ("bedrijven in 76 Kempische gemeenten")
	// en helpt deze parent-category-page te onderscheiden van de generieke gids.
	const gemeenteCountResult = db
		.select({
			count: sql<number>`COUNT(DISTINCT LOWER(${businesses.city}))`,
		})
		.from(businessCategories)
		.innerJoin(businesses, eq(businesses.id, businessCategories.businessId))
		.where(
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND ${businesses.city} IS NOT NULL AND ${businesses.city} != ''`,
		)
		.get();
	const gemeenteCount = gemeenteCountResult?.count ?? 0;

	// Branche × gemeente: welke gemeenten hebben genoeg bedrijven in deze
	// categorie voor een eigen /categorie/[slug]/[gemeente]-pagina? Dit is de
	// ontbrekende top-down link naar die hoog-converterende combo-pagina's
	// (27% CTR, nauwelijks geïndexeerd) — content-motor Golf 2 / KANS 1.
	// Drempel 5 = MIN_BUSINESSES van de combo-pagina (publishbaar; 5-9 = follow).
	const MIN_BUSINESSES_PER_GEMEENTE = 5;
	const cityCountRows = db
		.select({
			city: sql<string>`LOWER(${businesses.city})`,
			count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
		})
		.from(businesses)
		.innerJoin(businessCategories, eq(businesses.id, businessCategories.businessId))
		.where(
			sql`${businessCategories.categoryId} = ${category.id} AND ${businesses.status} = 'active' AND ${businesses.city} IS NOT NULL AND ${businesses.city} != ''`,
		)
		.groupBy(sql`LOWER(${businesses.city})`)
		.all();
	const cityToGemeente = buildCityToGemeenteMap();
	const gemeenteNameBySlug = new Map(getGemeenten().map((g) => [g.slug, g.name]));
	const gemeenteCounts = new Map<string, number>();
	for (const row of cityCountRows) {
		const gSlug = cityToGemeente.get(row.city);
		if (!gSlug) continue;
		gemeenteCounts.set(gSlug, (gemeenteCounts.get(gSlug) ?? 0) + row.count);
	}
	const branchePerGemeente = [...gemeenteCounts.entries()]
		.filter(([, c]) => c >= MIN_BUSINESSES_PER_GEMEENTE)
		.map(([gSlug, c]) => ({ slug: gSlug, name: gemeenteNameBySlug.get(gSlug) ?? gSlug, count: c }))
		.sort((a, b) => b.count - a.count)
		.slice(0, 12);

	// Top-3 subcategorieën op aantal bedrijven — als er subcategorieën bestaan,
	// gebruiken we de echte top voor de intro-prose. Anders blijft de intro
	// gewoon focused op category + gemeenteCount.
	const topSubcategories = [...subCatsWithCount]
		.sort((a, b) => b.count - a.count)
		.slice(0, 3)
		.filter((s) => s.count > 0);

	const breadcrumbItems = [
		{ name: "Home", url: "/" },
		{ name: "Bedrijvengids", url: "/bedrijvengids" },
		...(parent ? [{ name: parent.name, url: `/categorie/${parent.slug}` }] : []),
		{ name: category.name },
	];
	const breadcrumbSchema = buildBreadcrumbSchema(breadcrumbItems);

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

	// CollectionPage JSON-LD — beschrijft de pagina als verzameling bedrijven in
	// een categorie. mainEntity bevat de eerste 10 bedrijven van de huidige page
	// als ItemList; numberOfItems = totalCount (over alle pagina's). Description
	// hergebruikt de meta-description string (zelfde signal in HTML en schema).
	const collectionDescription = buildCategorieDescription(
		category.name,
		totalCount,
		subCategories.map((s) => s.name),
		DESCRIPTION_MAX_LENGTH,
	);
	const collectionPageSchema = buildCategoryCollectionSchema({
		categoryName: category.name,
		categorySlug: slug,
		description: collectionDescription,
		businessCount: totalCount,
		sampleBusinesses: businessCards.slice(0, 10).map((b) => ({ slug: b.slug, name: b.name })),
		startPosition: offset + 1,
	});

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				id={`breadcrumb-schema-${slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
			<script
				id={`collectionpage-schema-${slug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPageSchema) }}
			/>
			{businessCards.length > 0 && (
				<script
					id={`itemlist-schema-${slug}`}
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListSchema) }}
				/>
			)}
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
					<li className="font-medium text-gray-900">{category.name}</li>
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
							Bedrijven in {category.name}
						</h1>
						{category.description && <p className="mt-2 text-gray-600">{category.description}</p>}
						<p className="mt-1 text-sm text-gray-500">
							{totalCount} {totalCount === 1 ? "bedrijf" : "bedrijven"} in deze categorie
						</p>
					</div>
				</div>
			</div>

			{/* SEO-intro: per-categorie unieke prose met count, gemeente-count en  */}
			{/* top-subcategorieën. Doel: categorie-pages met te weinig unieke      */}
			{/* signaal (zoals /categorie/zakelijke-en-persoonlijke-dienstverlening */}
			{/* op pos 46) van page-5 naar page-1/2 te trekken — matcht intent       */}
			{/* "bedrijven {categorie} kempen".                                      */}
			{totalCount > 0 && (
				<section className="mb-10 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6">
					<div className="prose prose-sm max-w-none text-gray-700">
						<p>
							In de categorie <strong>{category.name}</strong> staan op Ondernemen in de Kempen{" "}
							<strong>
								{totalCount} {totalCount === 1 ? "bedrijf" : "bedrijven"}
							</strong>
							{gemeenteCount > 0 ? (
								<>
									{" "}
									verspreid over <strong>{gemeenteCount} Kempische gemeenten</strong>
								</>
							) : null}
							.{" "}
							{topSubcategories.length >= 2 ? (
								<>
									De grootste sub-branches binnen {category.name} zijn{" "}
									<Link
										href={`/categorie/${topSubcategories[0].slug}`}
										className="text-[#0C7ABF] hover:underline"
									>
										{topSubcategories[0].name.toLowerCase()}
									</Link>
									{topSubcategories.length >= 3 ? ", " : " en "}
									<Link
										href={`/categorie/${topSubcategories[1].slug}`}
										className="text-[#0C7ABF] hover:underline"
									>
										{topSubcategories[1].name.toLowerCase()}
									</Link>
									{topSubcategories.length >= 3 ? (
										<>
											{" en "}
											<Link
												href={`/categorie/${topSubcategories[2].slug}`}
												className="text-[#0C7ABF] hover:underline"
											>
												{topSubcategories[2].name.toLowerCase()}
											</Link>
										</>
									) : null}
									. Gebruik deze gids om contactgegevens, websites en vestigingsplaatsen van
									Kempische ondernemers te vinden.
								</>
							) : (
								<>
									Gebruik deze gids om contactgegevens, websites en vestigingsplaatsen van Kempische
									ondernemers te vinden — gratis en zonder registratie.
								</>
							)}
						</p>
					</div>
				</section>
			)}

			{/* Sub-categories */}
			{subCatsWithCount.length > 0 && (
				<div className="mb-10">
					<h2 className="mb-4 text-lg font-semibold text-gray-900">Subcategorieen</h2>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
						{subCatsWithCount.map((sub) => (
							<Link
								key={sub.slug}
								href={`/categorie/${sub.slug}`}
								className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm transition-all hover:border-gray-300 hover:shadow-sm"
							>
								<span className="font-medium text-gray-700">{sub.name}</span>
								<span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
									{sub.count}
								</span>
							</Link>
						))}
					</div>
				</div>
			)}

			{/* Branche per gemeente — top-down links naar de /categorie/[slug]/[gemeente]
			    combo-pagina's. Sluit het interne-link-gat (Golf 2): deze pagina's
			    hadden vrijwel geen inkomende links ondanks hoge CTR. */}
			{branchePerGemeente.length > 0 && (
				<div className="mb-10">
					<h2 className="mb-4 text-lg font-semibold text-gray-900">{category.name} per gemeente</h2>
					<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
						{branchePerGemeente.map((g) => (
							<Link
								key={g.slug}
								href={`/categorie/${slug}/${g.slug}`}
								className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3 text-sm transition-all hover:border-gray-300 hover:shadow-sm"
							>
								<span className="font-medium text-gray-700">
									{category.name} in {g.name}
								</span>
								<span className="ml-2 rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
									{g.count}
								</span>
							</Link>
						))}
					</div>
				</div>
			)}

			{/* Business grid */}
			{businessCards.length > 0 ? (
				<BedrijvengidsGrid
					initialItems={businessCards}
					totalCount={totalCount}
					pageSize={PAGE_SIZE}
					fetchUrl={`/api/bedrijvengids?categorie=${slug}`}
					startPage={safePage}
				/>
			) : (
				<div className="rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
					<h3 className="text-sm font-semibold text-gray-900">
						Nog geen bedrijven in deze categorie
					</h3>
					<p className="mt-1 text-sm text-gray-500">
						{subCatsWithCount.length > 0
							? "Bekijk de subcategorieen hierboven."
							: "Bekijk de volledige bedrijvengids."}
					</p>
					<Link
						href="/bedrijvengids"
						className="mt-4 inline-block text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						Naar bedrijvengids
					</Link>
				</div>
			)}

			{/* HTML pagination for SEO crawlability */}
			<Pagination currentPage={safePage} totalPages={totalPages} basePath={`/categorie/${slug}`} />

			<BackToTop />
		</div>
	);
}
