import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;

/**
 * Scrape events from MKB Eindhoven (WordPress + Elementor).
 * All events are on a single page at /activiteiten/.
 */
export async function scrapeMKBEindhoven(baseUrl: string): Promise<ParsedFeedItem[]> {
	const controller = new AbortController();
	const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

	let html: string;
	try {
		const response = await fetch(baseUrl, {
			signal: controller.signal,
			headers: { "User-Agent": "OndernemenInDeKempen/1.0 (feed aggregator)" },
		});
		clearTimeout(timeout);
		if (!response.ok) throw new Error(`HTTP ${response.status}`);
		html = await response.text();
	} catch (err) {
		clearTimeout(timeout);
		throw err;
	}

	return parseMKBPage(html);
}

const MONTH_MAP: Record<string, number> = {
	jan: 0,
	feb: 1,
	mrt: 2,
	mar: 2,
	apr: 3,
	mei: 4,
	may: 4,
	jun: 5,
	jul: 6,
	aug: 7,
	sep: 8,
	okt: 9,
	oct: 9,
	nov: 10,
	dec: 11,
};

/**
 * Parse MKB Eindhoven activiteiten page.
 * Structure: .row.row-style blocks with .date-day, .date-month, .activity-name (h2), .category-name (h2)
 * Links are <a> tags wrapping the content, pointing to /activiteiten/slug/
 */
function parseMKBPage(html: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];

	// Split on date-day spans — each event has exactly one
	const parts = html.split(/<span\s+class="date-day">/i);

	for (let i = 1; i < parts.length; i++) {
		const chunk = parts[i];

		// Extract day number (immediately after the split point)
		const dayMatch = chunk.match(/^(\d{1,2})<\/span>/);
		if (!dayMatch) continue;
		const day = Number.parseInt(dayMatch[1], 10);

		// Extract month
		const monthMatch = chunk.match(/<span\s+class="date-month">\s*(\w+)\s*<\/span>/i);
		if (!monthMatch) continue;
		const monthStr = monthMatch[1].toLowerCase();
		const month = MONTH_MAP[monthStr];
		if (month === undefined) continue;

		// Extract title from activity-name
		const titleMatch = chunk.match(/<h2\s+class="activity-name">\s*([\s\S]*?)\s*<\/h2>/i);
		const title = titleMatch ? stripHtml(titleMatch[1]) : "";
		if (!title) continue;

		// Extract category
		const categoryMatch = chunk.match(/<h2\s+class="category-name">\s*([\s\S]*?)\s*<\/h2>/i);
		const category = categoryMatch ? stripHtml(categoryMatch[1]) : "";

		// Extract link — first <a href="...mkbeindhoven.nl/activiteiten/...">
		const linkMatch = chunk.match(
			/<a\s+href="(https?:\/\/mkbeindhoven\.nl\/activiteiten\/[^"]+)"/i,
		);
		const eventUrl = linkMatch ? linkMatch[1] : undefined;

		// Extract image
		const imgMatch = chunk.match(/<img[^>]*src="([^"]+)"[^>]*>/i);
		const imageUrl = imgMatch ? imgMatch[1] : undefined;

		// Extract time
		const timeMatch = chunk.match(/<span\s+class="activity-time">\s*([\s\S]*?)\s*<\/span>/i);
		const time = timeMatch ? stripHtml(timeMatch[1]) : "";

		// Build date
		const year = new Date().getFullYear();
		let startDate = new Date(year, month, day);
		// If the date is in the past (more than 30 days), try next year
		if (startDate.getTime() < Date.now() - 30 * 24 * 60 * 60 * 1000) {
			startDate = new Date(year + 1, month, day);
		}

		// Generate slug from URL or title
		const slugMatch = eventUrl?.match(/\/activiteiten\/([^/]+)\/?$/);
		const slug = slugMatch ? slugMatch[1] : title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

		const description = [category ? `Type: ${category}` : "", time ? `Tijd: ${time}` : ""]
			.filter(Boolean)
			.join(" | ");

		items.push({
			externalId: `mkb-ehv-${slug}`,
			title,
			description,
			imageUrl,
			eventStartDate: startDate,
			eventLocation: "Eindhoven",
			externalUrl: eventUrl,
			publishedAt: startDate,
		});
	}

	return items;
}
