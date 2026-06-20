import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;
const MAX_PAGES = 7;
const EVENTS_PER_PAGE = 24;

/**
 * Scrape events from MetalBC.com (WordPress + FacetWP).
 * Pages through /events/page/N/ and extracts event cards.
 */
export async function scrapeMetalBCEvents(baseUrl: string): Promise<ParsedFeedItem[]> {
	const allItems: ParsedFeedItem[] = [];

	for (let page = 1; page <= MAX_PAGES; page++) {
		const url = page === 1 ? baseUrl : `${baseUrl.replace(/\/$/, "")}/page/${page}/`;

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

		let html: string;
		try {
			const response = await fetch(url, {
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

		const items = parseMetalBCPage(html);
		if (items.length === 0) break;

		allItems.push(...items);

		// If we got fewer than expected, it's the last page
		if (items.length < EVENTS_PER_PAGE) break;
	}

	return allItems;
}

/**
 * Parse a single MetalBC events listing page.
 * Event cards are <a> tags wrapping an image, h3 title, and ul with date/location.
 */
function parseMetalBCPage(html: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];

	// Match event card links: <a href="https://metalbc.com/events/slug/" class="...">...card content...</a>
	const cardRegex =
		/<a\s[^>]*href=["'](https?:\/\/metalbc\.com\/events\/[^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;

	for (const match of html.matchAll(cardRegex)) {
		const eventUrl = match[1];
		const cardHtml = match[2];

		// Skip pagination, category filter, and non-event links
		if (eventUrl.includes("/page/") || eventUrl.includes("/feed/")) continue;
		if (!cardHtml.includes("<h3")) continue;

		// Extract slug for ID
		const slugMatch = eventUrl.match(/\/events\/([^/]+)\/?$/);
		if (!slugMatch) continue;
		const slug = slugMatch[1];

		// Title from h3
		const titleMatch = cardHtml.match(/<h3[^>]*>([\s\S]*?)<\/h3>/i);
		const title = titleMatch ? stripHtml(titleMatch[1]) : "";
		if (!title) continue;

		// Date and location from <li> elements
		const listItems = Array.from(cardHtml.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi));
		let dateStr = "";
		let location = "";

		for (const li of listItems) {
			const text = stripHtml(li[1]);
			// Date patterns: "March 20, 2026" or "20 March 2026" or similar
			if (text.match(/\d{1,2}.*\d{4}/) || text.match(/\w+\s+\d{1,2},?\s+\d{4}/)) {
				dateStr = text;
			} else if (text.length > 2) {
				location = text;
			}
		}

		// Try to extract image
		const imgMatch = cardHtml.match(/<img[^>]*src=["']([^"']+)["'][^>]*>/i);
		const imageUrl = imgMatch ? imgMatch[1] : undefined;

		// Parse date
		let startDate: Date | undefined;
		if (dateStr) {
			// Try various date formats
			const parsed = new Date(dateStr);
			if (!Number.isNaN(parsed.getTime())) {
				startDate = parsed;
			}
		}

		items.push({
			externalId: `metalbc-${slug}`,
			title,
			description: "",
			imageUrl,
			eventStartDate: startDate,
			eventLocation: location || undefined,
			externalUrl: eventUrl,
			publishedAt: startDate,
		});
	}

	return items;
}
