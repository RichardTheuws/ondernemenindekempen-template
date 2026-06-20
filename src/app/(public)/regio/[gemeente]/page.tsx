import BackToTop from "@/components/back-to-top";
import BedrijvengidsGrid from "@/components/bedrijvengids-grid";
import BusinessMap from "@/components/business-map";
import GemeenteNewsTicker from "@/components/gemeente-news-ticker";
import LandelijkeDiensten from "@/components/landelijke-diensten";
import Pagination from "@/components/pagination";
import VlaamseDiensten from "@/components/vlaamse-diensten";
import { trackPageView } from "@/lib/analytics";
import { buildBreadcrumbSchema } from "@/lib/breadcrumbs";
import { SITE_URL, hreflangAlternates } from "@/lib/constants";
import { db } from "@/lib/db";
import {
	businessCategories,
	businesses,
	categories,
	feedItems,
	feedSources,
} from "@/lib/db/schema";
import { gemeenten as gemeentenTable } from "@/lib/db/schema";
import { GEMEENTEN, getGemeenteBySlug } from "@/lib/gemeenten";
import {
	GEMEENTE_COORDS,
	getAdjacentGemeenten as getAdjacentGemeentenFromCoords,
	truncate,
} from "@/lib/regio-content";
import { getRecruitAssociationsForGemeente } from "@/lib/verenigingen/queries";
import { SECTION_LABELS } from "@/lib/verenigingen/types";
import { and, asc, desc, eq, ne, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

// trackPageView() leest headers() + tickerItems heeft tijd-afhankelijk filter
// (publishedAt > maxAgeSeconds). Zonder force-dynamic prerendert Next.js de page
// op build-tijd → DYNAMIC_SERVER_USAGE error of stale tickerData. Zie
// .claude/agents/memory/shared.md "Next.js 15 gotchas".
export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;
// Minimum aantal bedrijven om als categorie-cross-link te tonen op /regio/[gem]
// (rapport 05 §5.2A — 5-15 links per gemeente onder "Bedrijven per branche").
// Afgestemd op MIN_BUSINESSES=5 van de /categorie/[slug]/[gemeente]-pagina
// (content-motor Golf 2): combo's met 5-9 bedrijven zijn publishbaar maar
// noindex,follow — door ze hier wél te linken krijgen die weespagina's
// inkomende follow-equity i.p.v. niets.
const CATEGORY_CROSSLINK_MIN = 5;
// Maximaal aantal tekens voor de <title> tag (Google snippet ~60 tekens)
const TITLE_MAX_LENGTH = 60;
// Maximaal aantal tekens voor de meta-description (Google snippet ~155 tekens)
const DESCRIPTION_MAX_LENGTH = 155;

// Richness score: claimed profiles first, then profiles with more data
const richnessScore = sql`(CASE WHEN ${businesses.claimedBy} IS NOT NULL THEN 4 ELSE 0 END) + (CASE WHEN ${businesses.longDescription} IS NOT NULL AND ${businesses.longDescription} != '' THEN 3 ELSE 0 END) + (CASE WHEN ${businesses.logoUrl} IS NOT NULL AND ${businesses.logoUrl} != '' THEN 2 ELSE 0 END) + (CASE WHEN ${businesses.website} IS NOT NULL AND ${businesses.website} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.email} IS NOT NULL AND ${businesses.email} != '' THEN 1 ELSE 0 END) + (CASE WHEN ${businesses.phone} IS NOT NULL AND ${businesses.phone} != '' THEN 1 ELSE 0 END)`;

interface PageProps {
	params: Promise<{ gemeente: string }>;
	searchParams: Promise<{ pagina?: string }>;
}

export function generateStaticParams() {
	return GEMEENTEN.map((g) => ({ gemeente: g.slug }));
}

/**
 * Query the top-N categorienamen (most-business-count) for the given dorpen.
 * Returns lowercase names suitable for inline prose. Defensive: returns [] on error.
 */
function getTopCategoriesForDorpen(dorpen: string[], limit = 3): string[] {
	try {
		const dorpenCondition = cityInDorpen(dorpen);
		const rows = db
			.select({
				name: categories.name,
				count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
			})
			.from(businessCategories)
			.innerJoin(businesses, eq(businessCategories.businessId, businesses.id))
			.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
			.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
			.groupBy(categories.name)
			.orderBy(sql`COUNT(DISTINCT ${businesses.id}) DESC`)
			.limit(limit)
			.all();
		return rows.map((r) => r.name.toLowerCase());
	} catch {
		return [];
	}
}

/**
 * Build the <title> tag voor /regio/[gemeente]. Pure helper — gedupliceerd in
 * metadata.test.ts voor unit-coverage (Next.js page-files mogen geen extra
 * named exports hebben, anders breekt de Next-types-codegen). Patroon match't
 * GSC-winning intent "bedrijven {gemeente}". Houdt max-length onder
 * TITLE_MAX_LENGTH met progressive fallback.
 */
function buildRegioTitle(gemeenteName: string, count: number, maxLength: number): string {
	const full =
		count > 0
			? `Bedrijven in ${gemeenteName} — ${count} ondernemers in de Kempen`
			: `Bedrijven in ${gemeenteName} — bedrijvengids voor de Kempen`;
	if (full.length <= maxLength) return full;
	if (count > 0) {
		const compact = `Bedrijven in ${gemeenteName} · ${count} ondernemers`;
		if (compact.length <= maxLength) return compact;
	}
	return truncate(`Bedrijven in ${gemeenteName}`, maxLength);
}

/**
 * Build the <meta name="description"> voor /regio/[gemeente]. Pure helper —
 * gedupliceerd in metadata.test.ts voor unit-coverage. Bouwt op count +
 * sectoren; valt terug op generieke fallback bij N=0.
 */
function buildRegioDescription(
	gemeenteName: string,
	count: number,
	topCategories: string[],
	gemeenteDescription: string,
	maxLength: number,
): string {
	const sectorList = topCategories.join(", ");
	const full =
		count > 0 && sectorList
			? `Overzicht van ${count} bedrijven in ${gemeenteName}: ondernemers in ${sectorList}. Gratis bedrijvengids voor de Kempen — vind contactgegevens, adres en website.`
			: count > 0
				? `Overzicht van ${count} bedrijven in ${gemeenteName}. Gratis bedrijvengids voor de Kempen — vind contactgegevens, adres en website.`
				: `Bedrijven in ${gemeenteName}. Gratis bedrijvengids voor de Kempen — ${gemeenteDescription}`;
	return truncate(full, maxLength);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { gemeente } = await params;
	const g = getGemeenteBySlug(gemeente);

	if (!g) {
		notFound();
	}

	// Verbeter title/description met DB-counts en sectoren — rapport 05 §1.1
	// Per-gemeente uniek genoeg dankzij {count} + top-3 categorieën uit DB.
	let count = 0;
	let topCategories: string[] = [];
	try {
		const dorpenCondition = cityInDorpen(g.dorpen);
		const countResult = db
			.select({ count: sql<number>`COUNT(*)` })
			.from(businesses)
			.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
			.get();
		count = countResult?.count ?? 0;

		// Probeer eerst hand-gecureerde sectoren uit gemeenten-tabel; val terug op
		// top-categorieën uit DB als sectors leeg is. Categorieën bieden altijd
		// per-gemeente variatie zelfs zonder editorial input.
		const gemeenteDb = db
			.select({ sectors: gemeentenTable.sectors })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.slug, gemeente))
			.get();
		const curatedSectors = (gemeenteDb?.sectors as string[] | null) ?? [];
		topCategories =
			curatedSectors.length > 0
				? curatedSectors.slice(0, 3).map((s) => s.toLowerCase())
				: getTopCategoriesForDorpen(g.dorpen, 3);
	} catch {
		// fallback to basic metadata if DB unavailable
	}

	// Title-format: "Bedrijven in {gemeente} — {N} ondernemers in de Kempen"
	// Winnende GSC-intent is "bedrijven {gemeente}" (12K imps voor /regio/bergeijk
	// alleen). Title MOET dat exact matchen om CTR > 0,06% te krijgen. Brand
	// komt NIET uit layout-template hier — we behouden `title: { absolute: ... }`
	// om dubbele " | Ondernemen in de Kempen"-suffix te voorkomen.
	// Bij namen die te lang zijn (bijv. Reusel-De Mierden) valt-ie terug op een
	// ingekort variant van max 60 tekens.
	const title = buildRegioTitle(g.name, count, TITLE_MAX_LENGTH);
	const description = buildRegioDescription(
		g.name,
		count,
		topCategories.slice(0, 3),
		g.description,
		DESCRIPTION_MAX_LENGTH,
	);

	return {
		// Absolute title: skip layout-template (" | Ondernemen in de Kempen") want
		// "Ondernemen in {gemeente}" brandt de pagina al — anders krijg je dubbele
		// brand-suffix in de SERP-snippet.
		title: { absolute: title },
		description,
		alternates: hreflangAlternates(`/regio/${gemeente}`),
		robots: { index: true, follow: true },
		openGraph: {
			title,
			description,
			url: `${SITE_URL}/regio/${gemeente}`,
		},
	};
}

function cityInDorpen(dorpen: string[]) {
	// Build a SQL condition that matches city (case-insensitive) against dorpen list
	const conditions = dorpen.map((d) => sql`LOWER(${businesses.city}) = ${d.toLowerCase()}`);
	return sql.join(conditions, sql` OR `);
}

/**
 * Wrap getAdjacentGemeenten — passes module-level GEMEENTEN array. Live in
 * src/lib/regio-content.ts for testability.
 */
function getAdjacentGemeenten(currentSlug: string, limit = 3) {
	return getAdjacentGemeentenFromCoords(currentSlug, GEMEENTEN, limit);
}

export default async function GemeentePage({ params, searchParams }: PageProps) {
	const { gemeente: gemeenteSlug } = await params;
	const queryParams = await searchParams;
	const currentPage = Math.max(1, Number(queryParams.pagina) || 1);

	const gemeente = getGemeenteBySlug(gemeenteSlug);
	if (!gemeente) {
		notFound();
	}

	await trackPageView(`/regio/${gemeenteSlug}`);

	// Wervingsblok (F3): verenigingen actief in deze gemeente, gesplitst lokaal/regionaal.
	const recruitAssociations = getRecruitAssociationsForGemeente(gemeenteSlug);
	const localAssociations = recruitAssociations.filter((a) => a.isPrimary);
	// Regionaal/landelijk kan lang worden; toon de meest relevante (meeste leden) eerst, cap op 6.
	const regionalAssociations = recruitAssociations
		.filter((a) => !a.isPrimary)
		.sort((x, y) => y.memberCount - x.memberCount)
		.slice(0, 6);

	const dorpenCondition = cityInDorpen(gemeente.dorpen);

	// Total count
	const countResult = db
		.select({ count: sql<number>`COUNT(*)` })
		.from(businesses)
		.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
		.get();

	const totalCount = countResult?.count ?? 0;

	// Pagination calculations
	const totalPages = Math.max(1, Math.ceil(totalCount / PAGE_SIZE));
	const safePage = Math.min(currentPage, totalPages);
	const offset = (safePage - 1) * PAGE_SIZE;

	// Get current page of businesses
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
			lat: businesses.lat,
			lng: businesses.lng,
		})
		.from(businesses)
		.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
		.orderBy(sql`${richnessScore} DESC`, asc(businesses.name))
		.limit(PAGE_SIZE)
		.offset(offset)
		.all();

	// Get categories for these businesses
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

	// Map markers for ALL businesses in this gemeente (not just current page)
	const allMarkerRows = db
		.select({
			lat: businesses.lat,
			lng: businesses.lng,
			name: businesses.name,
			slug: businesses.slug,
			city: businesses.city,
		})
		.from(businesses)
		.where(
			sql`${businesses.status} = 'active' AND ${businesses.lat} IS NOT NULL AND ${businesses.lng} IS NOT NULL AND (${dorpenCondition})`,
		)
		.all();

	const mapMarkers = allMarkerRows.map((b) => ({
		lat: b.lat as number,
		lng: b.lng as number,
		name: b.name,
		slug: b.slug,
		city: b.city ?? undefined,
	}));

	// Per-dorp counts (from full set, not just page)
	const dorpCountRows = db
		.select({
			city: businesses.city,
			count: sql<number>`COUNT(*)`,
		})
		.from(businesses)
		.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
		.groupBy(businesses.city)
		.all();

	const dorpCounts = gemeente.dorpen
		.map((dorp) => {
			const row = dorpCountRows.find((r) => r.city?.toLowerCase() === dorp.toLowerCase());
			return { dorp, count: row?.count ?? 0 };
		})
		.filter((d) => d.count > 0);

	// Get full gemeente DB record for gids data
	const gemeenteDb = db
		.select()
		.from(gemeentenTable)
		.where(eq(gemeentenTable.slug, gemeenteSlug))
		.get();

	const hasGids = !!(gemeenteDb?.highlights || gemeenteDb?.townHallAddress);

	const maxAgeSeconds = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
	const tickerItems = gemeenteDb
		? db
				.select({
					id: feedItems.id,
					title: feedItems.title,
					externalUrl: feedItems.externalUrl,
					publishedAt: feedItems.publishedAt,
				})
				.from(feedItems)
				.innerJoin(feedSources, eq(feedItems.feedSourceId, feedSources.id))
				.where(
					and(
						eq(feedSources.entityType, "gemeente"),
						eq(feedSources.entityId, gemeenteDb.id),
						ne(feedItems.status, "rejected"),
						sql`${feedItems.publishedAt} > ${maxAgeSeconds}`,
					),
				)
				.orderBy(desc(feedItems.publishedAt))
				.limit(10)
				.all()
		: [];

	const tickerData = tickerItems.map((item) => ({
		id: item.id,
		title: item.title,
		externalUrl: item.externalUrl,
		publishedAt: item.publishedAt?.toISOString() ?? null,
	}));

	// Categorie-cross-links — top categorieen met >= CATEGORY_CROSSLINK_MIN bedrijven
	// in deze gemeente (rapport 05 §5.2A). Linkt naar /categorie/[slug]/[gemeente]
	const categoryLinkRows = db
		.select({
			slug: categories.slug,
			name: categories.name,
			count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
		})
		.from(businessCategories)
		.innerJoin(businesses, eq(businessCategories.businessId, businesses.id))
		.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
		.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
		.groupBy(categories.slug, categories.name)
		.having(sql`COUNT(DISTINCT ${businesses.id}) >= ${CATEGORY_CROSSLINK_MIN}`)
		.orderBy(sql`COUNT(DISTINCT ${businesses.id}) DESC`)
		.limit(15)
		.all();

	const categoryLinks = categoryLinkRows.map((r) => ({
		slug: r.slug,
		name: r.name,
		count: r.count,
	}));

	// Top-3 categorieën voor de SEO-intro-tekst onder de H1. Onafhankelijk van
	// CATEGORY_CROSSLINK_MIN — ook kleine gemeenten krijgen een unieke intro.
	const introTopCategoryRows = db
		.select({
			slug: categories.slug,
			name: categories.name,
			count: sql<number>`COUNT(DISTINCT ${businesses.id})`,
		})
		.from(businessCategories)
		.innerJoin(businesses, eq(businessCategories.businessId, businesses.id))
		.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
		.where(sql`${businesses.status} = 'active' AND (${dorpenCondition})`)
		.groupBy(categories.slug, categories.name)
		.orderBy(sql`COUNT(DISTINCT ${businesses.id}) DESC`)
		.limit(3)
		.all();

	const introTopCategories = introTopCategoryRows.map((r) => ({
		slug: r.slug,
		name: r.name,
		count: r.count,
	}));

	// Buurgemeenten — top-3 dichtstbijzijnde voor cross-linking (rapport 05 §5.2A).
	const adjacentGemeenten = getAdjacentGemeenten(gemeenteSlug, 3);

	// AdministrativeArea/Place JSON-LD voor entity-disambiguation (rapport 05 §4.1)
	const coords = GEMEENTE_COORDS[gemeenteSlug];
	const placeSchema = {
		"@context": "https://schema.org",
		"@type": "AdministrativeArea",
		"@id": `${SITE_URL}/regio/${gemeenteSlug}#place`,
		name: gemeente.name,
		description:
			gemeenteDb?.description ??
			gemeente.description ??
			(gemeenteDb?.highlights ? gemeenteDb.highlights.slice(0, 200) : undefined),
		containedInPlace: [
			{
				"@type": "AdministrativeArea",
				name: gemeente.country === "BE" ? "Vlaanderen" : "Noord-Brabant",
			},
			{
				"@type": "AdministrativeArea",
				name: "De Kempen",
				"@id": `${SITE_URL}/de-kempen#place`,
			},
		],
		...(coords
			? {
					geo: {
						"@type": "GeoCoordinates",
						latitude: coords[0],
						longitude: coords[1],
					},
				}
			: {}),
		url: `${SITE_URL}/regio/${gemeenteSlug}`,
	};

	// FAQPage JSON-LD wanneer highlights >= 200 woorden — rapport 05 §4.1
	// Q&A's gebaseerd op DB-data (totalCount, sectors, associations)
	const highlightsWordCount = gemeenteDb?.highlights
		? gemeenteDb.highlights.split(/\s+/).filter(Boolean).length
		: 0;

	let faqPageSchema: Record<string, unknown> | null = null;
	if (highlightsWordCount >= 200 && totalCount > 0) {
		const sectorList = (gemeenteDb?.sectors as string[] | null) ?? [];
		const associationList =
			(gemeenteDb?.associations as { name: string; website?: string }[] | null) ?? [];

		const faqEntities: Array<{
			"@type": "Question";
			name: string;
			acceptedAnswer: { "@type": "Answer"; text: string };
		}> = [];

		faqEntities.push({
			"@type": "Question",
			name: `Hoeveel bedrijven zijn er in ${gemeente.name}?`,
			acceptedAnswer: {
				"@type": "Answer",
				text: `Op Ondernemen in de Kempen staan ${totalCount} actieve bedrijven geregistreerd in ${gemeente.name}. Het volledige overzicht is te vinden op /regio/${gemeenteSlug}.`,
			},
		});

		if (sectorList.length > 0) {
			faqEntities.push({
				"@type": "Question",
				name: `Wat zijn de sterke sectoren in ${gemeente.name}?`,
				acceptedAnswer: {
					"@type": "Answer",
					text: `De sterke sectoren in ${gemeente.name} zijn: ${sectorList.join(", ")}.`,
				},
			});
		}

		if (associationList.length > 0) {
			const assocText = associationList
				.map((a) => a.name)
				.filter(Boolean)
				.join(", ");
			if (assocText) {
				faqEntities.push({
					"@type": "Question",
					name: `Welke ondernemersverenigingen zitten in ${gemeente.name}?`,
					acceptedAnswer: {
						"@type": "Answer",
						text: `In ${gemeente.name} zijn de volgende ondernemersverenigingen actief: ${assocText}.`,
					},
				});
			}
		}

		if (gemeenteDb?.townHallAddress) {
			const phonePart = gemeenteDb.townHallPhone
				? ` Telefonisch te bereiken via ${gemeenteDb.townHallPhone}.`
				: "";
			faqEntities.push({
				"@type": "Question",
				name: `Waar zit het gemeentehuis van ${gemeente.name}?`,
				acceptedAnswer: {
					"@type": "Answer",
					text: `Het gemeentehuis van ${gemeente.name} is gevestigd aan ${gemeenteDb.townHallAddress}.${phonePart}`,
				},
			});
		}

		if (faqEntities.length >= 2) {
			faqPageSchema = {
				"@context": "https://schema.org",
				"@type": "FAQPage",
				mainEntity: faqEntities,
			};
		}
	}

	const breadcrumbSchema = buildBreadcrumbSchema([
		{ name: "Home", url: "/" },
		{ name: "Regio", url: "/regio" },
		{ name: gemeente.name },
	]);

	const itemListSchema = {
		"@context": "https://schema.org",
		"@type": "ItemList",
		"@id": `${SITE_URL}/regio/${gemeenteSlug}#itemlist`,
		itemListElement: businessCards.map((b, i) => ({
			"@type": "ListItem",
			position: offset + i + 1,
			url: `${SITE_URL}/bedrijvengids/${b.slug}`,
			name: b.name,
		})),
	};

	// CollectionPage schema — beschrijft de pagina als verzameling bedrijven in
	// gemeente (rapport 05 §4.1). about-link verwijst naar het Place-schema voor
	// entity-disambiguation.
	const collectionPageSchema = {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		name: `Bedrijvengids ${gemeente.name}`,
		description: `Overzicht van ${totalCount} bedrijven en ondernemers in ${gemeente.name} (${gemeente.country === "NL" ? "Noord-Brabant" : "Antwerpen, België"}).`,
		url: `${SITE_URL}/regio/${gemeenteSlug}`,
		isPartOf: {
			"@type": "WebSite",
			name: "Ondernemen in de Kempen",
			url: SITE_URL,
		},
		about: {
			"@id": `${SITE_URL}/regio/${gemeenteSlug}#place`,
		},
		mainEntity: {
			"@id": `${SITE_URL}/regio/${gemeenteSlug}#itemlist`,
		},
	};

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				id={`breadcrumb-schema-${gemeenteSlug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
			/>
			<script
				id={`place-schema-${gemeenteSlug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(placeSchema) }}
			/>
			<script
				id={`collectionpage-schema-${gemeenteSlug}`}
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionPageSchema) }}
			/>
			{faqPageSchema && (
				<script
					id={`faq-schema-${gemeenteSlug}`}
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(faqPageSchema) }}
				/>
			)}
			{businessCards.length > 0 && (
				<script
					id={`itemlist-schema-${gemeenteSlug}`}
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
						<Link href="/regio" className="hover:text-gray-700">
							Regio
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

			{/* Gemeente illustration */}
			<div className="mb-8 overflow-hidden rounded-lg">
				<Image
					src={`/uploads/gemeenten/${gemeenteSlug}/illustration.webp`}
					alt={`Illustratie van ${gemeente.name} in de Kempen`}
					width={1344}
					height={768}
					className="h-auto w-full"
					sizes="(max-width: 1280px) 100vw, 1280px"
					priority
				/>
			</div>

			{/* Header */}
			<div className="mb-8">
				<div className="flex items-center gap-2">
					<h1 className="text-3xl font-bold tracking-tight text-gray-900">
						Bedrijven in {gemeente.name}
					</h1>
					<span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-500">
						{gemeente.province}, {gemeente.country === "NL" ? "Nederland" : "België"}
					</span>
				</div>
				<p className="mt-2 text-gray-600">{gemeente.description}</p>
				<p className="mt-1 text-sm text-gray-500">
					{totalCount} {totalCount === 1 ? "bedrijf" : "bedrijven"} gevonden
				</p>
			</div>

			{/* SEO-intro: per-gemeente unieke prose met top-3 categorieën, plaats- */}
			{/* naam-mentions en cross-links naar buurgemeenten + /de-kempen.       */}
			{/* Doel: regio/bergeijk-paradox oplossen (10K imps op 0,04% CTR).      */}
			<section className="mb-10 rounded-lg border border-gray-200 bg-[#FDF8F3] p-6">
				<div className="prose prose-sm max-w-none text-gray-700">
					{totalCount > 0 ? (
						<p>
							In <strong>{gemeente.name}</strong> staan op Ondernemen in de Kempen{" "}
							<strong>
								{totalCount} {totalCount === 1 ? "bedrijf" : "bedrijven"}
							</strong>{" "}
							geregistreerd.{" "}
							{introTopCategories.length >= 2 ? (
								<>
									Lokale ondernemers in {gemeente.name} zijn vooral actief in{" "}
									<Link
										href={`/categorie/${introTopCategories[0].slug}/${gemeenteSlug}`}
										className="text-[#0C7ABF] hover:underline"
									>
										{introTopCategories[0].name.toLowerCase()}
									</Link>
									{introTopCategories.length >= 3 ? ", " : " en "}
									<Link
										href={`/categorie/${introTopCategories[1].slug}/${gemeenteSlug}`}
										className="text-[#0C7ABF] hover:underline"
									>
										{introTopCategories[1].name.toLowerCase()}
									</Link>
									{introTopCategories.length >= 3 ? (
										<>
											{" en "}
											<Link
												href={`/categorie/${introTopCategories[2].slug}/${gemeenteSlug}`}
												className="text-[#0C7ABF] hover:underline"
											>
												{introTopCategories[2].name.toLowerCase()}
											</Link>
										</>
									) : null}
									. Samen geven deze branches een goed beeld van het Kempische bedrijfsleven in{" "}
									{gemeente.name}.
								</>
							) : (
								<>
									Het ondernemerslandschap in {gemeente.name} is divers en deel van de bredere{" "}
									<Link href="/de-kempen" className="text-[#0C7ABF] hover:underline">
										streek De Kempen
									</Link>
									.
								</>
							)}
						</p>
					) : (
						<p>
							Voor <strong>{gemeente.name}</strong> staan nog geen bedrijven in onze gids. Help mee
							de Kempische bedrijvengids compleet te maken — meld jouw bedrijf{" "}
							<Link href="/aanmelden" className="text-[#0C7ABF] hover:underline">
								gratis aan
							</Link>
							.
						</p>
					)}
					<p>
						{gemeente.name} ligt in de Kempen, een streek die zich uitstrekt over{" "}
						{gemeente.country === "NL" ? "Noord-Brabant" : "de provincie Antwerpen in België"} en
						bekendstaat om zijn coöperatieve ondernemerscultuur. Ondernemers in {gemeente.name}{" "}
						werken vaak samen met collega-bedrijven uit naburige gemeenten zoals{" "}
						{adjacentGemeenten.length >= 2 ? (
							<>
								<Link
									href={`/regio/${adjacentGemeenten[0].slug}`}
									className="text-[#0C7ABF] hover:underline"
								>
									{adjacentGemeenten[0].name}
								</Link>
								{adjacentGemeenten.length >= 3 ? ", " : " en "}
								<Link
									href={`/regio/${adjacentGemeenten[1].slug}`}
									className="text-[#0C7ABF] hover:underline"
								>
									{adjacentGemeenten[1].name}
								</Link>
								{adjacentGemeenten.length >= 3 ? (
									<>
										{" en "}
										<Link
											href={`/regio/${adjacentGemeenten[2].slug}`}
											className="text-[#0C7ABF] hover:underline"
										>
											{adjacentGemeenten[2].name}
										</Link>
									</>
								) : null}
								.
							</>
						) : (
							<>
								andere{" "}
								<Link href="/de-kempen" className="text-[#0C7ABF] hover:underline">
									Kempische gemeenten
								</Link>
								.
							</>
						)}{" "}
						Bekijk hieronder de complete bedrijvengids voor {gemeente.name}, of duik dieper in de{" "}
						<Link href="/de-kempen" className="text-[#0C7ABF] hover:underline">
							regio De Kempen
						</Link>{" "}
						voor een breder regionaal perspectief.
					</p>
				</div>
			</section>

			{/* Gemeente gids sectie */}
			{hasGids && gemeenteDb && (
				<section className="mb-10 space-y-6">
					{/* Highlights / Over deze gemeente */}
					{gemeenteDb.highlights && (
						<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-6">
							<h2 className="mb-4 text-xl font-semibold text-gray-900">Over {gemeente.name}</h2>
							<div className="prose prose-sm max-w-none text-gray-700">
								{gemeenteDb.highlights.split("\n\n").map((p, i) => {
									const key = `hl-${i}`;
									if (p.startsWith("### "))
										return (
											<h4 key={key} className="mt-4 mb-1 font-semibold text-gray-900">
												{p.replace("### ", "")}
											</h4>
										);
									if (p.startsWith("## "))
										return (
											<h3 key={key} className="mt-5 mb-2 text-lg font-semibold text-gray-900">
												{p.replace("## ", "")}
											</h3>
										);
									if (p.startsWith("- ")) {
										const items = p.split("\n").filter((l) => l.startsWith("- "));
										return (
											<ul
												key={key}
												className="mt-1 list-inside list-disc space-y-0.5 text-gray-700"
											>
												{items.map((item) => (
													<li key={item.slice(0, 60)}>{item.replace("- ", "")}</li>
												))}
											</ul>
										);
									}
									return (
										<p key={key} className="mt-2">
											{p}
										</p>
									);
								})}
							</div>
						</div>
					)}

					{/* Info cards grid */}
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{/* Gemeentehuis */}
						{gemeenteDb.townHallAddress && (
							<div className="rounded-lg border border-gray-200 bg-white p-5">
								<h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
									Gemeentehuis
								</h3>
								<p className="text-sm text-gray-900">{gemeenteDb.townHallAddress}</p>
								{gemeenteDb.townHallPhone && (
									<p className="mt-1 text-sm text-gray-600">
										Tel:{" "}
										<a
											href={`tel:${gemeenteDb.townHallPhone.replace(/[\s-]/g, "")}`}
											className="text-[#0C7ABF] hover:underline"
										>
											{gemeenteDb.townHallPhone}
										</a>
									</p>
								)}
								{gemeenteDb.townHallEmail && (
									<p className="text-sm text-gray-600">{gemeenteDb.townHallEmail}</p>
								)}
								{gemeenteDb.website && (
									<a
										href={
											gemeenteDb.website.startsWith("http")
												? gemeenteDb.website
												: `https://${gemeenteDb.website}`
										}
										target="_blank"
										rel="noopener noreferrer"
										className="mt-1 inline-block text-sm text-[#0C7ABF] hover:underline"
									>
										{gemeenteDb.website}
									</a>
								)}
								{gemeenteDb.population && (
									<p className="mt-2 text-xs text-gray-400">
										{gemeenteDb.population.toLocaleString("nl-NL")} inwoners
									</p>
								)}
							</div>
						)}

						{/* Bedrijventerreinen */}
						{gemeenteDb.businessParks &&
							(gemeenteDb.businessParks as { name: string; hectares?: number }[]).length > 0 && (
								<div className="rounded-lg border border-gray-200 bg-white p-5">
									<h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
										Bedrijventerreinen
									</h3>
									<ul className="space-y-1">
										{(
											gemeenteDb.businessParks as {
												name: string;
												hectares?: number;
												description?: string;
											}[]
										).map((bp) => (
											<li key={bp.name} className="text-sm text-gray-700">
												<span className="font-medium">{bp.name}</span>
												{bp.hectares && <span className="text-gray-400"> ({bp.hectares} ha)</span>}
											</li>
										))}
									</ul>
								</div>
							)}

						{/* Ondernemersverenigingen */}
						{gemeenteDb.associations &&
							(gemeenteDb.associations as { name: string; website?: string }[]).length > 0 && (
								<div className="rounded-lg border border-gray-200 bg-white p-5">
									<h3 className="mb-2 text-sm font-semibold uppercase tracking-wide text-gray-500">
										Ondernemersverenigingen
									</h3>
									<ul className="space-y-1">
										{(
											gemeenteDb.associations as {
												name: string;
												website?: string;
												members?: number;
											}[]
										).map((a) => (
											<li key={a.name} className="text-sm">
												{a.website ? (
													<a
														href={a.website.startsWith("http") ? a.website : `https://${a.website}`}
														target="_blank"
														rel="noopener noreferrer"
														className="text-[#0C7ABF] hover:underline"
													>
														{a.name}
													</a>
												) : (
													<span className="text-gray-700">{a.name}</span>
												)}
												{a.members && <span className="text-gray-400"> ({a.members} leden)</span>}
											</li>
										))}
									</ul>
								</div>
							)}
					</div>

					{/* Sectoren + bereikbaarheid + regionaal */}
					<div className="flex flex-wrap gap-4">
						{gemeenteDb.sectors && (gemeenteDb.sectors as string[]).length > 0 && (
							<div>
								<span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
									Sterke sectoren:{" "}
								</span>
								{(gemeenteDb.sectors as string[]).map((s) => (
									<span
										key={s}
										className="mr-1.5 inline-block rounded-full bg-gray-100 px-2.5 py-0.5 text-xs text-gray-600"
									>
										{s}
									</span>
								))}
							</div>
						)}
						{gemeenteDb.transport && (
							<div>
								<span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
									Bereikbaarheid:{" "}
								</span>
								<span className="text-xs text-gray-600">{gemeenteDb.transport}</span>
							</div>
						)}
						{gemeenteDb.regionalCooperation && (
							<div>
								<span className="text-xs font-semibold uppercase tracking-wide text-gray-500">
									Regionaal:{" "}
								</span>
								<span className="text-xs text-gray-600">{gemeenteDb.regionalCooperation}</span>
							</div>
						)}
					</div>

					{/* Landelijke diensten */}
					{gemeente.country === "NL" && <LandelijkeDiensten />}
					{gemeente.country === "BE" && <VlaamseDiensten />}
				</section>
			)}

			{/* Categorie-cross-links — "Bedrijven per branche in {gem}" (rapport 05 §5.2A) */}
			{categoryLinks.length > 0 && (
				<section className="mb-10 rounded-lg border border-gray-200 bg-white p-6">
					<h2 className="mb-4 text-xl font-semibold text-gray-900">
						Bedrijven per branche in {gemeente.name}
					</h2>
					<p className="mb-4 text-sm text-gray-600">
						Bekijk de bedrijven in {gemeente.name} per branche of categorie.
					</p>
					<ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
						{categoryLinks.map((cl) => (
							<li key={cl.slug}>
								<Link
									href={`/categorie/${cl.slug}/${gemeenteSlug}`}
									className="flex items-center justify-between rounded border border-gray-100 bg-gray-50 px-3 py-2 text-sm text-gray-700 transition-colors hover:border-gray-300 hover:bg-white hover:text-[#0C7ABF]"
								>
									<span>{cl.name}</span>
									<span className="text-xs text-gray-400">{cl.count}</span>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			{/* Wervingsblok — sluit je aan bij een lokale vereniging (F3) */}
			{recruitAssociations.length > 0 && (
				<section className="mb-10 rounded-lg border border-[#0C7ABF]/20 bg-[#FDF8F3] p-6">
					<h2 className="mb-2 text-xl font-semibold text-gray-900">
						Ondernemer in {gemeente.name}? Sluit je aan bij een vereniging
					</h2>
					<p className="mb-5 text-sm text-gray-600">
						Lokale ondernemersverenigingen en netwerken verbinden ondernemers in de Kempen — meer
						bereik, kennis en nieuwe klanten. Bekijk welke bij je passen.
					</p>
					{[
						{ title: `Lokaal in ${gemeente.name}`, items: localAssociations },
						{ title: "Regionaal actief in de Kempen", items: regionalAssociations },
					].map((group) =>
						group.items.length > 0 ? (
							<div key={group.title} className="mb-4 last:mb-0">
								<h3 className="mb-2 text-sm font-semibold text-gray-700">{group.title}</h3>
								<ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
									{group.items.map((a) => (
										<li key={a.id}>
											<Link
												href={`/ondernemersverenigingen/${a.slug}`}
												className="flex h-full items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 transition-colors hover:border-[#0C7ABF]/40"
											>
												<div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#E0F2FE] text-sm font-semibold text-[#0A6BA8]">
													{a.name.charAt(0)}
												</div>
												<div className="min-w-0">
													<p className="truncate text-sm font-semibold text-gray-900">{a.name}</p>
													<p className="text-xs text-gray-500">
														{SECTION_LABELS[a.section]}
														{a.memberCount > 0 ? ` · ${a.memberCount} leden in de gids` : ""}
													</p>
													<span className="mt-1 inline-block text-xs font-medium text-[#0A6BA8]">
														Word lid &rarr;
													</span>
												</div>
											</Link>
										</li>
									))}
								</ul>
							</div>
						) : null,
					)}
				</section>
			)}

			{/* Gemeente news ticker */}
			<GemeenteNewsTicker items={tickerData} />

			{/* Map */}
			{mapMarkers.length > 0 && (
				<section className="mb-10">
					<BusinessMap markers={mapMarkers} className="h-72" />
				</section>
			)}

			{/* Dorpen filter chips */}
			{dorpCounts.length > 1 && (
				<div className="mb-6 flex flex-wrap gap-2">
					{dorpCounts.map((d) => (
						<span
							key={d.dorp}
							className="rounded-full border border-gray-200 bg-white px-3 py-1 text-sm text-gray-600"
						>
							{d.dorp} <span className="text-gray-400">({d.count})</span>
						</span>
					))}
				</div>
			)}

			{/* Business grid */}
			{businessCards.length > 0 ? (
				<BedrijvengidsGrid
					initialItems={businessCards}
					totalCount={totalCount}
					pageSize={PAGE_SIZE}
					fetchUrl={`/api/bedrijvengids?gemeente=${gemeenteSlug}`}
					startPage={safePage}
				/>
			) : (
				<div className="rounded-lg border border-gray-200 bg-white px-6 py-16 text-center">
					<h3 className="text-sm font-semibold text-gray-900">
						Nog geen bedrijven in deze gemeente
					</h3>
					<p className="mt-1 text-sm text-gray-500">
						Ken je een bedrijf in {gemeente.name}? Meld het gratis aan.
					</p>
					<div className="mt-4 flex items-center justify-center gap-4">
						<Link
							href="/aanmelden"
							className="text-sm font-medium text-gray-900 underline underline-offset-4 hover:text-gray-600"
						>
							Gratis aanmelden
						</Link>
						<Link
							href="/bedrijvengids"
							className="text-sm font-medium text-gray-500 underline underline-offset-4 hover:text-gray-700"
						>
							Bekijk alle bedrijven
						</Link>
					</div>
				</div>
			)}

			{/* HTML pagination for SEO crawlability */}
			<Pagination
				currentPage={safePage}
				totalPages={totalPages}
				basePath={`/regio/${gemeenteSlug}`}
			/>

			<BackToTop />
		</div>
	);
}
