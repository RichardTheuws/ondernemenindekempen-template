import { db } from "@/lib/db";
import { entityNews, feedItems, feedSources } from "@/lib/db/schema";
import { getEntityCountries, getEntityNames } from "@/lib/entity-utils";
import { SOURCE_TYPES, type SourceType, classifySource } from "@/lib/feeds/source-types";
import { getCountryForGemeenteSlug } from "@/lib/gemeenten";
import { cleanFeedText } from "@/lib/text-utils";
import { and, desc, eq, inArray, isNotNull, lte, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

const ITEMS_PER_PAGE = 12;
const ALLOWED_ENTITY_TYPES = ["business", "association", "gemeente"] as const;

interface UnifiedNewsItem {
	id: number;
	title: string;
	slug: string | null;
	content: string;
	imageUrl: string | null;
	publishedAt: string | null;
	entityName: string;
	isExternal: boolean;
	externalUrl: string | null;
	sourceName: string | null;
	_country: "NL" | "BE" | null;
	_sourceType: SourceType;
}

export async function GET(request: NextRequest) {
	const page = Math.max(1, Number(request.nextUrl.searchParams.get("pagina")) || 1);
	const landFilter = request.nextUrl.searchParams.get("land")?.trim() ?? "";
	const rawType = request.nextUrl.searchParams.get("type")?.trim() ?? "";
	const typeFilter: SourceType | "" = (SOURCE_TYPES as readonly string[]).includes(rawType)
		? (rawType as SourceType)
		: "";

	const nowTs = Math.floor(Date.now() / 1000);
	const maxAgeTs = nowTs - 180 * 24 * 60 * 60;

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

	// Feed news — include rawData + source entity info for country detection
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

	// Filter out orphaned entity_news (entity_id=0) — prefer feed version
	const validEntities = entityItems.filter((item) => item.entityId > 0);

	// Build dedup sets from valid entity items (by title and external URL)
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

	// Batch lookup entity names + countries (avoids N+1 queries)
	const allEntities = [
		...validEntities.map((item) => ({ entityType: item.entityType, entityId: item.entityId })),
		...dedupedFeedNews
			.filter((f) => f.sourceEntityType && f.sourceEntityId)
			.map((f) => ({
				entityType: f.sourceEntityType as string,
				entityId: f.sourceEntityId as number,
			})),
	];
	const entityNameMap = getEntityNames(allEntities);
	const entityCountryMap = getEntityCountries(allEntities);

	// Merge with country info
	const unified: UnifiedNewsItem[] = [
		...validEntities.map((item) => ({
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
			let gemeenteSlug: string | null = null;
			if (f.rawData) {
				try {
					gemeenteSlug = (JSON.parse(f.rawData) as { gemeenteSlug?: string }).gemeenteSlug ?? null;
				} catch {
					// ignore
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

	// Apply source-type filter
	const filtered = typeFilter
		? countryFiltered.filter((item) => item._sourceType === typeFilter)
		: countryFiltered;

	filtered.sort((a, b) => {
		const aTime = a.publishedAt ? new Date(a.publishedAt).getTime() : 0;
		const bTime = b.publishedAt ? new Date(b.publishedAt).getTime() : 0;
		return bTime - aTime;
	});

	const totalCount = filtered.length;
	const offset = (page - 1) * ITEMS_PER_PAGE;
	// Strip _country and _sourceType before sending to client
	const items = filtered
		.slice(offset, offset + ITEMS_PER_PAGE)
		.map(({ _country, _sourceType, ...rest }) => rest);

	return NextResponse.json({ items, totalCount });
}
