import { db } from "@/lib/db";
import { events, feedItems, feedSources } from "@/lib/db/schema";
import { getEntityCountries, getEntityNames, getGemeenteNames } from "@/lib/entity-utils";
import { getCountryForGemeenteSlug } from "@/lib/gemeenten";
import { cleanFeedText } from "@/lib/text-utils";
import { and, asc, desc, eq, sql } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

const ITEMS_PER_PAGE = 12;

interface UnifiedEvent {
	id: number;
	title: string;
	slug: string | null;
	startDate: string;
	location: string | null;
	description: string | null;
	entityName: string;
	eventType: string | null;
	costType: string | null;
	costDescription: string | null;
	gemeenteSlug: string | null;
	gemeenteName: string | null;
	isExternal: boolean;
	externalUrl: string | null;
	sourceName: string | null;
	imageUrl: string | null;
	_country: "NL" | "BE" | null;
}

export async function GET(request: NextRequest) {
	const params = request.nextUrl.searchParams;
	const page = Math.max(1, Number(params.get("pagina")) || 1);
	const showPast = params.get("toon") === "afgelopen";
	const landFilter = params.get("land")?.trim() ?? "";
	const nowTs = Math.floor(Date.now() / 1000);

	const targetCountry = landFilter ? (landFilter === "nl" ? "NL" : "BE") : null;

	// Build filter conditions
	const conditions = [eq(events.status, "published")];

	if (!showPast) {
		conditions.push(sql`${events.startDate} >= ${nowTs}`);
	} else {
		conditions.push(sql`${events.startDate} < ${nowTs}`);
	}

	if (params.get("gemeente")) {
		conditions.push(eq(events.gemeenteSlug, params.get("gemeente") as string));
	}
	if (params.get("type")) {
		conditions.push(
			eq(
				events.eventType,
				params.get("type") as "netwerkborrel" | "workshop" | "lezing" | "markt" | "overig",
			),
		);
	}
	if (params.get("kosten") === "gratis") {
		conditions.push(eq(events.costType, "free"));
	} else if (params.get("kosten") === "betaald") {
		conditions.push(eq(events.costType, "paid"));
	}

	// Fetch entity events
	const entityEvents = db
		.select()
		.from(events)
		.where(and(...conditions))
		.orderBy(showPast ? desc(events.startDate) : asc(events.startDate))
		.all();

	// Fetch feed events (only when no type/kosten filter)
	const hasTypeFilter = !!(params.get("type") || params.get("kosten"));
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
						params.get("gemeente")
							? sql`json_extract(${feedItems.rawData}, '$.gemeenteSlug') = ${params.get("gemeente")}`
							: undefined,
					),
				)
				.orderBy(showPast ? desc(feedItems.eventStartDate) : asc(feedItems.eventStartDate))
				.all();

	// Pre-parse feed event gemeente slugs
	const feedEventsFiltered = feedEventsRaw.filter((f) => f.eventStartDate !== null);
	const feedGemeenteSlugs = feedEventsFiltered.map((f) => {
		if (!f.rawData) return null;
		try {
			return (JSON.parse(f.rawData) as { gemeenteSlug?: string }).gemeenteSlug ?? null;
		} catch {
			return null;
		}
	});

	// Batch lookup gemeente names (avoids N+1 queries)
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

	// Merge with country info
	const unified: UnifiedEvent[] = [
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

	const totalCount = filtered.length;
	const offset = (page - 1) * ITEMS_PER_PAGE;
	// Strip _country before sending to client
	const items = filtered
		.slice(offset, offset + ITEMS_PER_PAGE)
		.map(({ _country, ...rest }) => rest);

	return NextResponse.json({ items, totalCount });
}
