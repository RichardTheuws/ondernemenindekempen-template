import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;
const MAX_PAGES = 5;

/**
 * Scrape events from an Odoo events page (e.g. example.odoo.com/event).
 * Handles pagination automatically.
 */
export async function scrapeOdooEvents(baseUrl: string): Promise<ParsedFeedItem[]> {
	const allItems: ParsedFeedItem[] = [];

	for (let page = 1; page <= MAX_PAGES; page++) {
		const url = page === 1 ? baseUrl : `${baseUrl}/page/${page}`;
		const pageUrl = new URL(url);
		if (!pageUrl.searchParams.has("date")) {
			pageUrl.searchParams.set("date", "upcoming");
		}

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

		let html: string;
		try {
			const response = await fetch(pageUrl.toString(), {
				signal: controller.signal,
				headers: { "User-Agent": "OndernemenInDeKempen/1.0 (feed aggregator)" },
			});
			clearTimeout(timeout);
			if (!response.ok) break;
			html = await response.text();
		} catch {
			clearTimeout(timeout);
			break;
		}

		const items = parseOdooEventsPage(html, pageUrl.origin);
		if (items.length === 0) break;

		allItems.push(...items);

		// Check if there's a next page
		if (!html.includes(`/page/${page + 1}`)) break;
	}

	return allItems;
}

/**
 * Parse a single Odoo events listing page.
 * Extracts events by matching event card links with date metadata.
 */
function parseOdooEventsPage(html: string, origin: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];

	// Extract startDate metadata from <time> elements or structured data
	const dates = extractDates(html);

	// Find all event card links: <a href="/event/{slug}..." ...>...</a>
	const eventCardRegex =
		/<a\s[^>]*href=["']\/event\/([^"'\/]+)(?:\/register)?["'][^>]*>([\s\S]*?)<\/a>/gi;
	const cardMatches = Array.from(html.matchAll(eventCardRegex));
	let dateIndex = 0;

	for (const match of cardMatches) {
		const slug = match[1];
		const cardHtml = match[2];

		// Skip non-event links (like pagination, filters)
		if (!slug || slug === "page" || slug.startsWith("?")) continue;

		// Extract numeric ID from slug (e.g., "captains-dinner-73" → "73")
		const idMatch = slug.match(/-(\d+)$/);
		const eventId = idMatch ? idMatch[1] : slug;

		const title = extractTitle(cardHtml);
		if (!title) continue;

		const description = extractDescription(cardHtml, title);
		const location = extractLocation(cardHtml);
		const startDate = dates[dateIndex] || undefined;
		dateIndex++;

		items.push({
			externalId: `odoo-event-${eventId}`,
			title,
			description,
			eventStartDate: startDate,
			eventLocation: location || undefined,
			externalUrl: `${origin}/event/${slug}`,
			publishedAt: startDate,
		});
	}

	return items;
}

/** Extract dates from Odoo page metadata or <time> elements */
function extractDates(html: string): Date[] {
	const dates: Date[] = [];

	// Method 1: <time> elements with datetime attribute
	for (const m of html.matchAll(/<time[^>]*datetime=["']([^"']+)["'][^>]*>/gi)) {
		const d = new Date(m[1]);
		if (!Number.isNaN(d.getTime())) dates.push(d);
	}
	if (dates.length > 0) return dates;

	// Method 2: data-start attribute on event elements
	for (const m of html.matchAll(/data-start=["']([^"']+)["']/gi)) {
		const d = new Date(m[1]);
		if (!Number.isNaN(d.getTime())) dates.push(d);
	}
	if (dates.length > 0) return dates;

	// Method 3: Look for ISO dates in script/meta tags
	for (const m of html.matchAll(
		/["']startDate["']\s*:\s*["'](\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})["']/gi,
	)) {
		const d = new Date(m[1]);
		if (!Number.isNaN(d.getTime())) dates.push(d);
	}

	return dates;
}

/** Extract event title from card HTML — tries heading tags first, then bold text */
function extractTitle(cardHtml: string): string {
	// Try h3-h6 headings
	const headingMatch = cardHtml.match(/<h[3-6][^>]*>([\s\S]*?)<\/h[3-6]>/i);
	if (headingMatch) return stripHtml(headingMatch[1]);

	// Try <strong> or <b> as fallback
	const boldMatch = cardHtml.match(/<(?:strong|b)[^>]*>([\s\S]*?)<\/(?:strong|b)>/i);
	if (boldMatch) return stripHtml(boldMatch[1]);

	return "";
}

/** Extract description — text that isn't the title or location */
function extractDescription(cardHtml: string, title: string): string {
	// Look for subtitle/description paragraphs or spans
	const paragraphs = cardHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/gi) || [];

	for (const p of paragraphs) {
		const text = stripHtml(p);
		// Skip empty, title duplicates, and location strings
		if (!text || text === title) continue;
		if (text.match(/^[^,]+,\s*(Nederland|België)/)) continue;
		if (text.length < 200) return text;
	}

	// Try <span> elements with text content
	const spans =
		cardHtml.match(/<span[^>]*class="[^"]*text-muted[^"]*"[^>]*>([\s\S]*?)<\/span>/gi) || [];
	for (const span of spans) {
		const text = stripHtml(span);
		if (text && text !== title && text.length > 10) return text;
	}

	return "";
}

/** Extract location from card HTML */
function extractLocation(cardHtml: string): string | null {
	// Look for location markers (fa-map-marker icon followed by text)
	const locMarker = cardHtml.match(/fa-map-marker[^>]*>[\s]*<\/i>\s*([\s\S]*?)(?:<\/|<br|<div)/i);
	if (locMarker) {
		const loc = stripHtml(locMarker[1]).trim();
		if (loc) return loc;
	}

	// Look for paragraphs containing location patterns (City, Country)
	const paragraphs = cardHtml.match(/<p[^>]*>([\s\S]*?)<\/p>/gi) || [];
	for (const p of paragraphs) {
		const text = stripHtml(p);
		if (text.match(/^[^,]+,\s*(Nederland|België)/)) return text;
		// Match just a city name (known Kempen cities)
		if (
			text.match(
				/^(Hapert|Bladel|Eersel|Reusel|Oirschot|Veldhoven|Waalre|Valkenswaard|Best|Bergeijk|Heeze|Hilvarenbeek|Goirle|Oisterwijk)$/i,
			)
		)
			return text;
	}

	return null;
}
