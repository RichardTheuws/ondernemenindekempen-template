import BackToTop from "@/components/back-to-top";
import EvenementenList from "@/components/evenementen-list";
import { EventFilters } from "@/components/event-filters";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { events, feedItems, feedSources } from "@/lib/db/schema";
import { getEntityCountries, getEntityNames, getGemeenteNames } from "@/lib/entity-utils";
import { getCountryForGemeenteSlug, getGemeenten } from "@/lib/gemeenten";
import { cleanFeedText } from "@/lib/text-utils";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Evenementen in de Kempen",
	description: "Evenementen, netwerkbijeenkomsten en activiteiten voor ondernemers in de Kempen.",
	alternates: { canonical: "/evenementen" },
	openGraph: {
		title: "Evenementen in de Kempen — Ondernemen in de Kempen",
		description: "Evenementen, netwerkbijeenkomsten en activiteiten voor ondernemers in de Kempen.",
		url: `${SITE_URL}/evenementen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-evenementen.webp`,
				width: 1200,
				height: 630,
				alt: "Evenementen en netwerkbijeenkomsten voor ondernemers in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Evenementen in de Kempen — Ondernemen in de Kempen",
		description: "Evenementen, netwerkbijeenkomsten en activiteiten voor ondernemers in de Kempen.",
		images: [`${SITE_URL}/uploads/pages/og-evenementen.webp`],
	},
};

const ITEMS_PER_PAGE = 12;

interface PageProps {
	searchParams: Promise<{
		gemeente?: string;
		type?: string;
		kosten?: string;
		toon?: string;
		land?: string;
	}>;
}

export default async function EvenementenPage({ searchParams }: PageProps) {
	await trackPageView("/evenementen");
	const params = await searchParams;
	const showPast = params.toon === "afgelopen";
	const landFilter = (params.land?.trim() ?? "") as "" | "nl" | "be";
	const nowTs = Math.floor(Date.now() / 1000);

	const targetCountry = landFilter ? (landFilter === "nl" ? "NL" : "BE") : null;

	// Build filter conditions for entity events
	const conditions = [eq(events.status, "published")];

	if (!showPast) {
		conditions.push(sql`${events.startDate} >= ${nowTs}`);
	} else {
		conditions.push(sql`${events.startDate} < ${nowTs}`);
	}

	if (params.gemeente) {
		conditions.push(eq(events.gemeenteSlug, params.gemeente));
	}
	if (params.type) {
		conditions.push(
			eq(
				events.eventType,
				params.type as "netwerkborrel" | "workshop" | "lezing" | "markt" | "overig",
			),
		);
	}
	if (params.kosten === "gratis") {
		conditions.push(eq(events.costType, "free"));
	} else if (params.kosten === "betaald") {
		conditions.push(eq(events.costType, "paid"));
	}

	const whereClause = and(...conditions);

	// Fetch entity events
	const entityEvents = db
		.select()
		.from(events)
		.where(whereClause)
		.orderBy(showPast ? desc(events.startDate) : asc(events.startDate))
		.all();

	// Fetch approved feed events (only when no type/kosten filter)
	const hasTypeFilter = !!(params.type || params.kosten);
	const feedEventsRaw = hasTypeFilter
		? []
		: db
				.select({
					id: feedItems.id,
					title: feedItems.title,
					description: feedItems.description,
					externalUrl: feedItems.externalUrl,
					eventStartDate: feedItems.eventStartDate,
					eventLocation: feedItems.eventLocation,
					sourceName: feedSources.name,
					rawData: feedItems.rawData,
					sourceEntityType: feedSources.entityType,
					sourceEntityId: feedSources.entityId,
				})
				.from(feedItems)
				.innerJoin(feedSources, eq(feedItems.feedSourceId, feedSources.id))
				.where(
					and(
						eq(feedItems.targetType, "event"),
						eq(feedItems.status, "approved"),
						showPast
							? sql`${feedItems.eventStartDate} < ${nowTs}`
							: sql`${feedItems.eventStartDate} >= ${nowTs}`,
						params.gemeente
							? sql`json_extract(${feedItems.rawData}, '$.gemeenteSlug') = ${params.gemeente}`
							: undefined,
					),
				)
				.orderBy(showPast ? desc(feedItems.eventStartDate) : asc(feedItems.eventStartDate))
				.all();

	// Collect all gemeente slugs and entity lookups for batch resolution
	const feedEventsFiltered = feedEventsRaw.filter((f) => f.eventStartDate !== null);
	const feedGemeenteSlugs = feedEventsFiltered.map((f) => {
		if (!f.rawData) return null;
		try {
			return (JSON.parse(f.rawData) as { gemeenteSlug?: string }).gemeenteSlug ?? null;
		} catch {
			return null;
		}
	});

	const allGemeenteSlugs = [
		...entityEvents.map((e) => e.gemeenteSlug),
		...feedGemeenteSlugs,
	].filter((s): s is string => !!s);
	const gemeenteNameMap = getGemeenteNames(allGemeenteSlugs);

	// Batch lookup entity names + countries (avoids N+1 queries)
	const allEntities = [
		...entityEvents.map((e) => ({ entityType: e.entityType, entityId: e.entityId })),
		...feedEventsFiltered
			.filter((f) => f.sourceEntityType && f.sourceEntityId)
			.map((f) => ({
				entityType: f.sourceEntityType as string,
				entityId: f.sourceEntityId as number,
			})),
	];
	const entityNameMap = getEntityNames(allEntities);
	const entityCountryMap = getEntityCountries(allEntities);

	// Merge and serialize dates as ISO strings, with country info
	const unified = [
		...entityEvents.map((e) => {
			const country = e.gemeenteSlug
				? getCountryForGemeenteSlug(e.gemeenteSlug)
				: (entityCountryMap.get(`${e.entityType}:${e.entityId}`) ?? null);

			return {
				id: e.id,
				title: e.title,
				slug: e.slug,
				startDate: new Date(e.startDate).toISOString(),
				location: e.location,
				description: e.description ?? null,
				entityName: entityNameMap.get(`${e.entityType}:${e.entityId}`) ?? "Onbekend",
				eventType: e.eventType,
				costType: e.costType,
				costDescription: e.costDescription,
				gemeenteSlug: e.gemeenteSlug,
				gemeenteName: e.gemeenteSlug ? (gemeenteNameMap.get(e.gemeenteSlug) ?? null) : null,
				isExternal: false,
				externalUrl: e.externalUrl,
				sourceName: null,
				imageUrl: e.imageUrl,
				_country: country,
			};
		}),
		...feedEventsFiltered.map((f, idx) => {
			const gemeenteSlug = feedGemeenteSlugs[idx];

			let country: "NL" | "BE" | null = gemeenteSlug
				? getCountryForGemeenteSlug(gemeenteSlug)
				: null;
			if (!country && f.sourceEntityType && f.sourceEntityId) {
				country = entityCountryMap.get(`${f.sourceEntityType}:${f.sourceEntityId}`) ?? null;
			}

			return {
				id: f.id + 1_000_000,
				title: f.title,
				slug: null,
				startDate: new Date(f.eventStartDate as Date).toISOString(),
				location: f.eventLocation,
				description: f.description ? cleanFeedText(f.description) : null,
				entityName: f.sourceName,
				eventType: null,
				costType: null,
				costDescription: null,
				gemeenteSlug,
				gemeenteName: gemeenteSlug ? (gemeenteNameMap.get(gemeenteSlug) ?? null) : null,
				isExternal: true,
				externalUrl: f.externalUrl,
				sourceName: f.sourceName,
				imageUrl: null,
				_country: country,
			};
		}),
	];

	// Apply country filter
	const filtered = targetCountry
		? unified.filter((item) => item._country === targetCountry || item._country === null)
		: unified;

	// Sort
	filtered.sort((a, b) => {
		const aTime = new Date(a.startDate).getTime();
		const bTime = new Date(b.startDate).getTime();
		return showPast ? bTime - aTime : aTime - bTime;
	});

	// Strip internal _country field before sending to client
	const cleanedItems = filtered.map(({ _country, ...rest }) => rest);

	const totalCount = cleanedItems.length;
	const initialItems = cleanedItems.slice(0, ITEMS_PER_PAGE);

	// Build gemeente list, filtered by country when land filter is active
	const allGemeenten = getGemeenten();
	const gemeentenList = landFilter
		? allGemeenten
				.filter((g) => g.country === (landFilter === "nl" ? "NL" : "BE"))
				.map((g) => ({ slug: g.slug, name: g.name }))
		: allGemeenten.map((g) => ({ slug: g.slug, name: g.name }));

	const hasFilters = !!(params.gemeente || params.type || params.kosten || landFilter);

	// Build API fetch URL for infinite scroll
	const fetchUrlParams = new URLSearchParams();
	if (params.gemeente) fetchUrlParams.set("gemeente", params.gemeente);
	if (params.type) fetchUrlParams.set("type", params.type);
	if (params.kosten) fetchUrlParams.set("kosten", params.kosten);
	if (params.toon) fetchUrlParams.set("toon", params.toon);
	if (landFilter) fetchUrlParams.set("land", landFilter);
	const fetchUrl = `/api/evenementen${fetchUrlParams.toString() ? `?${fetchUrlParams}` : ""}`;

	const internalEvents = initialItems.filter((e) => !e.isExternal && e.slug);
	const eventsJsonLd =
		internalEvents.length > 0
			? {
					"@context": "https://schema.org",
					"@type": "ItemList",
					numberOfItems: totalCount,
					itemListElement: internalEvents.map((e, i) => ({
						"@type": "ListItem",
						position: i + 1,
						url: `${SITE_URL}/evenementen/${e.slug}`,
						name: e.title,
					})),
				}
			: null;

	// Helper to build filter URL preserving other params when changing land
	function buildLandUrl(land: string): string {
		const p = new URLSearchParams();
		if (land) p.set("land", land);
		// When changing land, reset gemeente (it may not exist in the new country)
		if (params.type) p.set("type", params.type);
		if (params.kosten) p.set("kosten", params.kosten);
		if (params.toon) p.set("toon", params.toon);
		const qs = p.toString();
		return qs ? `/evenementen?${qs}` : "/evenementen";
	}

	// Helper for upcoming/past toggle preserving all filters
	function buildToggleUrl(toon?: string): string {
		const p = new URLSearchParams();
		if (landFilter) p.set("land", landFilter);
		if (params.gemeente) p.set("gemeente", params.gemeente);
		if (params.type) p.set("type", params.type);
		if (params.kosten) p.set("kosten", params.kosten);
		if (toon) p.set("toon", toon);
		const qs = p.toString();
		return qs ? `/evenementen?${qs}` : "/evenementen";
	}

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{eventsJsonLd && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsJsonLd) }}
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
					<li className="text-gray-900">Evenementen</li>
				</ol>
			</nav>

			<div className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">
					Evenementen in de Kempen
				</h1>
				<p className="mt-2 text-gray-600">
					Netwerkbijeenkomsten, workshops en activiteiten voor ondernemers in de regio.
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
						href={buildLandUrl(option.value)}
						className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
							landFilter === option.value
								? "border-[#0C7ABF] bg-[#0C7ABF] text-white"
								: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
						}`}
					>
						{option.label}
					</Link>
				))}
			</div>

			{/* Filters */}
			<div className="mb-6">
				<EventFilters gemeenten={gemeentenList} />
			</div>

			{/* Toggle upcoming/past */}
			<div className="mb-4 flex items-center justify-between">
				<p className="text-sm text-gray-500">
					{totalCount} evenement{totalCount !== 1 ? "en" : ""} gevonden
				</p>
				<div className="flex gap-2">
					<Link
						href={buildToggleUrl()}
						className={`rounded-md px-3 py-1 text-sm font-medium ${
							!showPast
								? "bg-[#0C7ABF] text-white"
								: "border border-gray-300 text-gray-600 hover:bg-gray-50"
						}`}
					>
						Aankomend
					</Link>
					<Link
						href={buildToggleUrl("afgelopen")}
						className={`rounded-md px-3 py-1 text-sm font-medium ${
							showPast
								? "bg-[#0C7ABF] text-white"
								: "border border-gray-300 text-gray-600 hover:bg-gray-50"
						}`}
					>
						Afgelopen
					</Link>
				</div>
			</div>

			{/* Events list with infinite scroll */}
			{initialItems.length === 0 ? (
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
							d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
						/>
					</svg>
					<h3 className="mt-4 text-sm font-semibold text-gray-900">Geen evenementen gevonden</h3>
					<p className="mt-1 text-sm text-gray-500">
						{hasFilters
							? "Geen evenementen voor deze filters."
							: "Er staan momenteel geen evenementen gepland."}
					</p>
					{hasFilters ? (
						<Link
							href="/evenementen"
							className="mt-4 inline-block text-sm font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8]"
						>
							Alle filters wissen
						</Link>
					) : (
						<div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
							<Link href="/nieuws" className="font-medium text-[#0C7ABF] hover:underline">
								Bekijk nieuws →
							</Link>
							<Link
								href="/ondernemersverenigingen"
								className="font-medium text-[#0C7ABF] hover:underline"
							>
								Naar verenigingen →
							</Link>
						</div>
					)}
				</div>
			) : (
				<EvenementenList
					key={`${landFilter}-${params.gemeente ?? ""}-${params.type ?? ""}-${params.kosten ?? ""}-${params.toon ?? ""}`}
					initialItems={initialItems}
					totalCount={totalCount}
					pageSize={ITEMS_PER_PAGE}
					fetchUrl={fetchUrl}
				/>
			)}

			<BackToTop />
		</div>
	);
}
