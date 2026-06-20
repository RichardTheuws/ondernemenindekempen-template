import BackToTop from "@/components/back-to-top";
import NieuwsFilter from "@/components/nieuws-filter";
import NieuwsGrid from "@/components/nieuws-grid";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { entityNews, feedItems, feedSources } from "@/lib/db/schema";
import { getEntityCountries, getEntityNames } from "@/lib/entity-utils";
import { SOURCE_TYPES, type SourceType, classifySource } from "@/lib/feeds/source-types";
import { getCountryForGemeenteSlug } from "@/lib/gemeenten";
import { cleanFeedText } from "@/lib/text-utils";
import { and, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Nieuws",
	description: "Nieuws en updates van ondernemers en organisaties in de Kempen.",
	alternates: { canonical: "/nieuws" },
	openGraph: {
		title: "Nieuws — Ondernemen in de Kempen",
		description: "Nieuws en updates van ondernemers en organisaties in de Kempen.",
		url: `${SITE_URL}/nieuws`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-nieuws.webp`,
				width: 1200,
				height: 630,
				alt: "Nieuwsoverzicht van ondernemers en organisaties in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Nieuws — Ondernemen in de Kempen",
		description: "Nieuws en updates van ondernemers en organisaties in de Kempen.",
		images: [`${SITE_URL}/uploads/pages/og-nieuws.webp`],
	},
};

const ITEMS_PER_PAGE = 12;
const ALLOWED_ENTITY_TYPES = ["business", "association", "gemeente"] as const;

interface PageProps {
	searchParams: Promise<{
		land?: string;
		type?: string;
	}>;
}

export default async function NieuwsPage({ searchParams }: PageProps) {
	await trackPageView("/nieuws");
	const params = await searchParams;
	const landFilter = (params.land?.trim() ?? "") as "" | "nl" | "be";
	const rawType = params.type?.trim() ?? "";
	const typeFilter: SourceType | "" = (SOURCE_TYPES as readonly string[]).includes(rawType)
		? (rawType as SourceType)
		: "";

	const nowTs = Math.floor(Date.now() / 1000);
	const maxAgeTs = nowTs - 180 * 24 * 60 * 60; // 180 days

	const targetCountry = landFilter ? (landFilter === "nl" ? "NL" : "BE") : null;

	// Entity news — only published items (publishedAt set AND <= now)
	const entityItems = db
		.select()
		.from(entityNews)
		.where(
			and(
				isNotNull(entityNews.publishedAt),
				lte(entityNews.publishedAt, new Date()),
				inArray(entityNews.entityType, [...ALLOWED_ENTITY_TYPES]),
			),
		)
		.orderBy(desc(entityNews.publishedAt))
		.all();

	// Feed news (approved, last 180 days) — include rawData for gemeente detection
	const feedNewsRaw = db
		.select({
			id: feedItems.id,
			title: feedItems.title,
			description: feedItems.description,
			imageUrl: feedItems.imageUrl,
			externalUrl: feedItems.externalUrl,
			publishedAt: feedItems.publishedAt,
			sourceName: feedSources.name,
			rawData: feedItems.rawData,
			sourceEntityType: feedSources.entityType,
			sourceEntityId: feedSources.entityId,
		})
		.from(feedItems)
		.innerJoin(feedSources, eq(feedItems.feedSourceId, feedSources.id))
		.where(
			and(
				eq(feedItems.targetType, "news"),
				eq(feedItems.status, "approved"),
				sql`${feedItems.publishedAt} > ${maxAgeTs}`,
			),
		)
		.orderBy(desc(feedItems.publishedAt))
		.all();

	// Build dedup sets from valid entity items (by title and external URL)
	const validEntities = entityItems.filter((item) => item.entityId > 0);
	const entityTitles = new Set(validEntities.map((item) => item.title.toLowerCase().trim()));
	const entityUrls = new Set(
		validEntities.filter((item) => item.externalUrl).map((item) => item.externalUrl as string),
	);

	// Deduplicate: skip feed items that match an entity_news item by title or URL
	const dedupedFeedNews = feedNewsRaw.filter((f) => {
		if (f.externalUrl && entityUrls.has(f.externalUrl)) return false;
		if (entityTitles.has(f.title.toLowerCase().trim())) return false;
		return true;
	});

	// Filter out entity_news with entity_id=0 (orphaned feed imports — prefer feed version)
	const validEntityItems = entityItems.filter((item) => item.entityId > 0);

	// Batch lookup entity names + countries (avoids N+1 queries)
	const allEntities = [
		...validEntityItems.map((item) => ({ entityType: item.entityType, entityId: item.entityId })),
		...dedupedFeedNews
			.filter((f) => f.sourceEntityType && f.sourceEntityId)
			.map((f) => ({
				entityType: f.sourceEntityType as string,
				entityId: f.sourceEntityId as number,
			})),
	];
	const entityNameMap = getEntityNames(allEntities);
	const entityCountryMap = getEntityCountries(allEntities);

	// Merge and serialize dates as ISO strings for client component
	const unified = [
		...validEntityItems.map((item) => ({
			id: item.id,
			title: item.title,
			slug: item.slug,
			content: item.content,
			imageUrl: item.imageUrl,
			publishedAt: item.publishedAt ? new Date(item.publishedAt).toISOString() : null,
			entityName: entityNameMap.get(`${item.entityType}:${item.entityId}`) ?? "Onbekend",
			isExternal: !!item.isExternal,
			externalUrl: item.externalUrl ?? null,
			sourceName: null,
			_country: entityCountryMap.get(`${item.entityType}:${item.entityId}`) ?? null,
			_sourceType: classifySource(item.entityType, null),
		})),
		...dedupedFeedNews.map((f) => {
			// Resolve country: try rawData.gemeenteSlug first, then source entity
			let gemeenteSlug: string | null = null;
			if (f.rawData) {
				try {
					gemeenteSlug = (JSON.parse(f.rawData) as { gemeenteSlug?: string }).gemeenteSlug ?? null;
				} catch {
					// ignore parse errors
				}
			}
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
				content: cleanFeedText(f.description ?? ""),
				imageUrl: f.imageUrl,
				publishedAt: f.publishedAt ? new Date(f.publishedAt).toISOString() : null,
				entityName: f.sourceName,
				isExternal: true,
				externalUrl: f.externalUrl,
				sourceName: f.sourceName,
				_country: country,
				_sourceType: classifySource(f.sourceEntityType, f.sourceName),
			};
		}),
	];

	// Apply country filter
	const countryFiltered = targetCountry
		? unified.filter((item) => item._country === targetCountry || item._country === null)
		: unified;

	// Source-type counts (computed against country-filtered set so the chips
	// reflect what the user would actually see when toggling).
	const typeCounts = new Map<SourceType, number>();
	for (const item of countryFiltered) {
		typeCounts.set(item._sourceType, (typeCounts.get(item._sourceType) ?? 0) + 1);
	}
	const availableTypes = SOURCE_TYPES.filter((t) => (typeCounts.get(t) ?? 0) > 0).map((t) => ({
		type: t,
		count: typeCounts.get(t) ?? 0,
	}));

	// Apply source-type filter on top of country filter
	const filtered = typeFilter
		? countryFiltered.filter((item) => item._sourceType === typeFilter)
		: countryFiltered;

	filtered.sort((a, b) => {
		const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
		const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
		return bTime - aTime;
	});

	// Strip internal fields before sending to client
	const cleanedItems = filtered.map(({ _country, _sourceType, ...rest }) => rest);

	const total = cleanedItems.length;
	const initialItems = cleanedItems.slice(0, ITEMS_PER_PAGE);

	// Build API fetch URL for infinite scroll
	const fetchUrlParams = new URLSearchParams();
	if (landFilter) fetchUrlParams.set("land", landFilter);
	if (typeFilter) fetchUrlParams.set("type", typeFilter);
	const fetchUrl = `/api/nieuws${fetchUrlParams.toString() ? `?${fetchUrlParams}` : ""}`;

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumbs */}
			<nav aria-label="Breadcrumb" className="mb-6">
				<ol className="flex items-center gap-1.5 text-sm text-gray-400">
					<li>
						<Link href="/" className="hover:text-gray-600">
							Home
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li className="text-gray-900">Nieuws</li>
				</ol>
			</nav>

			<div className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">Nieuws</h1>
				<p className="mt-2 text-gray-600">
					Nieuws en updates van ondernemers en organisaties in de Kempen.
					{total > 0 && <span className="ml-1 text-gray-400">({total} berichten)</span>}
				</p>
			</div>

			{/* Country filter chips — preserve type when switching country */}
			<div className="mb-3 flex flex-wrap items-center gap-2">
				<span className="text-xs text-gray-500">Regio:</span>
				{[
					{ value: "", label: "Hele Kempen" },
					{ value: "nl", label: "Nederland" },
					{ value: "be", label: "België" },
				].map((option) => {
					const params = new URLSearchParams();
					if (option.value) params.set("land", option.value);
					if (typeFilter) params.set("type", typeFilter);
					const qs = params.toString();
					return (
						<Link
							key={option.value}
							href={qs ? `/nieuws?${qs}` : "/nieuws"}
							className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
								landFilter === option.value
									? "border-[#0C7ABF] bg-[#0C7ABF] text-white"
									: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
							}`}
						>
							{option.label}
						</Link>
					);
				})}
			</div>

			{/* Source-type filter chips */}
			<NieuwsFilter activeType={typeFilter} land={landFilter} availableTypes={availableTypes} />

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
							d="M12 7.5h1.5m-1.5 3h1.5m-7.5 3h7.5m-7.5 3h7.5m3-9h3.375c.621 0 1.125.504 1.125 1.125V18a2.25 2.25 0 01-2.25 2.25M16.5 7.5V18a2.25 2.25 0 002.25 2.25M16.5 7.5V4.875c0-.621-.504-1.125-1.125-1.125H4.125C3.504 3.75 3 4.254 3 4.875V18a2.25 2.25 0 002.25 2.25h13.5"
						/>
					</svg>
					<h3 className="mt-4 text-sm font-semibold text-gray-900">Geen nieuwsberichten</h3>
					<p className="mt-1 text-sm text-gray-500">
						Er zijn nog geen nieuwsberichten gepubliceerd.
					</p>
					{landFilter || typeFilter ? (
						<Link
							href="/nieuws"
							className="mt-4 inline-block text-sm font-medium text-[#0C7ABF] underline underline-offset-4 hover:text-[#0A6BA8]"
						>
							Alle filters wissen
						</Link>
					) : (
						<div className="mt-4 flex flex-wrap justify-center gap-x-6 gap-y-2 text-sm">
							<Link href="/evenementen" className="font-medium text-[#0C7ABF] hover:underline">
								Bekijk evenementen →
							</Link>
							<Link href="/kennisbank" className="font-medium text-[#0C7ABF] hover:underline">
								Lees de kennisbank →
							</Link>
						</div>
					)}
				</div>
			) : (
				<NieuwsGrid
					key={`${landFilter}|${typeFilter}`}
					initialItems={initialItems}
					totalCount={total}
					pageSize={ITEMS_PER_PAGE}
					fetchUrl={fetchUrl}
				/>
			)}

			<BackToTop />
		</div>
	);
}
