import { db } from "@/lib/db";
import { feedItems, feedSources } from "@/lib/db/schema";
import { and, eq, gte, or, sql } from "drizzle-orm";
import { isBlacklistedUrl } from "./blacklist";
import { makeTitleSignature } from "./dedupe";
import { detectGemeente } from "./gemeente-detector";
import { fetchOgImage } from "./og-image";
import type { ParsedFeedItem } from "./parser";
import { parseFeed } from "./parser";
import { getScraperForUrl } from "./scrapers/registry";

const FETCH_TIMEOUT = 10_000;
const MAX_CONSECUTIVE_ERRORS = 5;
const MAX_AGE_DAYS = 180;
// Vrij ruim: veel kwaliteitsfeeds (FD, Volkskrant, NOS) leveren alleen
// een lead-zin in description; pas blacklist + title-check zorgen voor de
// echte spam-filter. Titles korter dan 3 woorden zijn vaak placeholders.
const MIN_DESCRIPTION_WORDS = 8;
const MIN_TITLE_WORDS = 3;
/**
 * Per-fetch ceiling. Prevents DB blow-up when a feed publishes its full
 * historical archive in one response — e.g. Bouwwereld returns ~2.500 items
 * in one shot. We sort by pubDate DESC and keep the most recent N.
 */
export const MAX_ITEMS_PER_FETCH = 100;
/** Window used for cross-source title-signature dedupe (see dedupe.ts). */
const DEDUPE_WINDOW_DAYS = 7;

/** Reason codes returned by {@link assessQuality}. */
export type QualitySkipReason = "title_too_short" | "description_too_short" | "blacklisted";

/**
 * Heuristic quality filter applied to every parsed feed item before insert.
 *
 * Returns null when the item passes; otherwise a machine-readable reason
 * suitable for logging. Rules:
 *   - title < MIN_TITLE_WORDS → "title_too_short"
 *   - description < MIN_DESCRIPTION_WORDS → "description_too_short"
 *   - externalUrl matches blacklist → "blacklisted"
 *
 * Events (items with eventStartDate) are exempt from the description
 * length rule — calendar entries are legitimately short.
 */
export function assessQuality(item: ParsedFeedItem): QualitySkipReason | null {
	if (isBlacklistedUrl(item.externalUrl)) return "blacklisted";

	const titleWords = countWords(item.title);
	if (titleWords < MIN_TITLE_WORDS) return "title_too_short";

	if (!item.eventStartDate) {
		const descWords = countWords(item.description);
		if (descWords < MIN_DESCRIPTION_WORDS) return "description_too_short";
	}
	return null;
}

/**
 * Sort feed items by `publishedAt` descending and keep the first `limit`.
 *
 * Items with no `publishedAt` are treated as oldest (sort to the end), so
 * dated items always win when the cap kicks in. Pure / non-mutating —
 * returns a new array. Exported for direct testing.
 */
export function limitToMostRecent(items: ParsedFeedItem[], limit: number): ParsedFeedItem[] {
	if (items.length <= limit) return items;
	return items
		.slice()
		.sort((a, b) => (b.publishedAt?.getTime() ?? 0) - (a.publishedAt?.getTime() ?? 0))
		.slice(0, limit);
}

function countWords(text: string | null | undefined): number {
	if (!text) return 0;
	const trimmed = text.trim();
	if (!trimmed) return 0;
	return trimmed.split(/\s+/).length;
}

interface FetchResult {
	sourceId: number;
	sourceName: string;
	newItems: number;
	error?: string;
}

/**
 * Fetch all active feed sources that are due for a fetch.
 * Pass `{ force: true }` to ignore the per-source interval (used by manual
 * triggers after seeding new sources or shipping a parser-fix).
 */
export async function fetchAllFeeds(options: { force?: boolean } = {}): Promise<FetchResult[]> {
	const now = new Date();
	const results: FetchResult[] = [];

	const dueClause = or(
		sql`${feedSources.lastFetchedAt} IS NULL`,
		sql`${feedSources.lastFetchedAt} < (${Math.floor(now.getTime() / 1000)} - ${feedSources.fetchIntervalMinutes} * 60)`,
	);

	const sources = db
		.select()
		.from(feedSources)
		.where(
			options.force
				? eq(feedSources.status, "active")
				: and(eq(feedSources.status, "active"), dueClause),
		)
		.all();

	for (const source of sources) {
		const result = await fetchSingleFeed(source);
		results.push(result);
	}

	return results;
}

async function fetchSingleFeed(source: typeof feedSources.$inferSelect): Promise<FetchResult> {
	const result: FetchResult = {
		sourceId: source.id,
		sourceName: source.name,
		newItems: 0,
	};

	try {
		let items: ParsedFeedItem[];

		if (source.feedType === "scraper") {
			const scraper = getScraperForUrl(source.url);
			if (!scraper) throw new Error(`No scraper found for URL: ${source.url}`);
			items = await scraper(source.url);
		} else {
			const controller = new AbortController();
			const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

			const response = await fetch(source.url, {
				signal: controller.signal,
				headers: {
					"User-Agent": "OndernemenInDeKempen/1.0 (feed aggregator)",
				},
			});
			clearTimeout(timeout);

			if (!response.ok) {
				throw new Error(`HTTP ${response.status}`);
			}

			const content = await response.text();
			items = parseFeed(content, source.feedType as "rss" | "atom" | "ical");
		}

		const maxAgeDate = new Date(Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000);

		// Cap items per fetch (most recent first) — see limitToMostRecent().
		items = limitToMostRecent(items, MAX_ITEMS_PER_FETCH);

		// Apply keyword filter if set
		const keywords = source.filterKeywords
			? source.filterKeywords
					.split(",")
					.map((k) => k.trim().toLowerCase())
					.filter(Boolean)
			: [];

		const dedupeCutoff = new Date(Date.now() - DEDUPE_WINDOW_DAYS * 24 * 60 * 60 * 1000);

		for (const item of items) {
			// Skip items older than MAX_AGE_DAYS
			if (item.publishedAt && item.publishedAt < maxAgeDate) continue;

			// Apply keyword filter — item must match at least one keyword in title, description, or location
			if (keywords.length > 0) {
				const searchText = [item.title, item.description, item.eventLocation]
					.filter(Boolean)
					.join(" ")
					.toLowerCase();
				if (!keywords.some((kw) => searchText.includes(kw))) continue;
			}

			// Quality filter (min word counts, blacklist) — applied after keyword filter
			// so deliberately keyword-targeted items aren't measured against length.
			const qualityIssue = assessQuality(item);
			if (qualityIssue) {
				console.warn(`[feed:${source.name}] skip "${item.title.slice(0, 60)}": ${qualityIssue}`);
				continue;
			}

			// Per-source dedup check (same source republishing same external_id)
			const existing = db
				.select({ id: feedItems.id })
				.from(feedItems)
				.where(
					and(eq(feedItems.feedSourceId, source.id), eq(feedItems.externalId, item.externalId)),
				)
				.get();

			if (existing) continue;

			// Cross-source dedup via lossy title signature — catches the DPG-trio
			// (ED, BD, BN DeStem) and the Nieuwe Oogst editions that republish the
			// same content under different feed_source_ids. Window: last 7 days
			// (DEDUPE_WINDOW_DAYS) to keep the index lookup cheap and to allow
			// genuine re-runs of recurring story types after a fortnight.
			const titleSignature = makeTitleSignature(item.title);
			if (titleSignature) {
				const dup = db
					.select({ id: feedItems.id, sourceName: feedSources.name })
					.from(feedItems)
					.leftJoin(feedSources, eq(feedItems.feedSourceId, feedSources.id))
					.where(
						and(
							eq(feedItems.titleSignature, titleSignature),
							gte(feedItems.createdAt, dedupeCutoff),
						),
					)
					.get();

				if (dup) {
					console.warn(
						`[feed:${source.name}] duplicate title signature: "${item.title.slice(0, 60)}" (existing source: ${dup.sourceName ?? "unknown"})`,
					);
					continue;
				}
			}

			// og:image fallback (opt-in per source). Only fire when parser yielded
			// no image AND we have an externalUrl to scrape. Failures return null
			// — we just persist without an image, same as today.
			let resolvedImageUrl = item.imageUrl ?? null;
			if (!resolvedImageUrl && source.enableOgImageFallback && item.externalUrl) {
				resolvedImageUrl = await fetchOgImage(item.externalUrl);
			}

			// Determine target type: source override > auto-detect
			const targetType =
				source.targetType ?? (source.feedType === "ical" || item.eventStartDate ? "event" : "news");

			// Auto-detect gemeente from location or content
			const locationText = item.eventLocation || item.description || item.title;

			db.insert(feedItems)
				.values({
					feedSourceId: source.id,
					externalId: item.externalId,
					externalUrl: item.externalUrl,
					title: item.title,
					description: item.description || null,
					content: item.content || null,
					imageUrl: resolvedImageUrl,
					publishedAt: item.publishedAt || null,
					eventStartDate: item.eventStartDate || null,
					eventEndDate: item.eventEndDate || null,
					eventLocation: item.eventLocation || null,
					status: "approved",
					targetType,
					titleSignature,
					rawData: JSON.stringify({
						gemeenteSlug: detectGemeente(locationText),
					}),
				})
				.run();

			result.newItems++;
		}

		// Update source: success — reset consecutive error count
		db.update(feedSources)
			.set({
				lastFetchedAt: new Date(),
				lastError: null,
				consecutiveErrors: 0,
				updatedAt: new Date(),
			})
			.where(eq(feedSources.id, source.id))
			.run();
	} catch (err) {
		const errorMsg = err instanceof Error ? err.message : "Unknown error";
		result.error = errorMsg;

		const nextCount = (source.consecutiveErrors ?? 0) + 1;
		db.update(feedSources)
			.set({
				lastFetchedAt: new Date(),
				lastError: errorMsg,
				consecutiveErrors: nextCount,
				updatedAt: new Date(),
				...(nextCount >= MAX_CONSECUTIVE_ERRORS ? { status: "error" as const } : {}),
			})
			.where(eq(feedSources.id, source.id))
			.run();
	}

	return result;
}
