import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;
const MAX_PAGES = 8;

/**
 * Scrape events from Voka.be (Drupal) filtered for Mechelen-Kempen region.
 * Region filter: region[0]=390 (Mechelen-Kempen).
 */
export async function scrapeVokaEvents(baseUrl: string): Promise<ParsedFeedItem[]> {
	const allItems: ParsedFeedItem[] = [];

	for (let page = 0; page < MAX_PAGES; page++) {
		const url = new URL(baseUrl);
		if (page > 0) url.searchParams.set("page", String(page));
		// Ensure region filter is set
		if (!url.searchParams.has("region[0]")) {
			url.searchParams.set("region[0]", "390");
			url.searchParams.set("customized", "true");
		}

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

		let html: string;
		try {
			const response = await fetch(url.toString(), {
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

		const items = parseVokaPage(html);
		if (items.length === 0) break;

		allItems.push(...items);

		// Check for next page link
		if (!html.includes(`page=${page + 1}`)) break;
	}

	return allItems;
}

const DUTCH_MONTHS: Record<string, number> = {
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
 * Parse a single Voka events listing page.
 * Structure: <article class="node--type-event card"> with card__title, card__date, card__category
 */
function parseVokaPage(html: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];

	// Split on <article> boundaries
	const articles = html.split(/<article\s[^>]*node--type-event[^>]*>/i);

	for (let i = 1; i < articles.length; i++) {
		const card = articles[i].split(/<\/article>/)[0];

		// Title from h2.card__title
		const titleMatch = card.match(/<h2\s+class="card__title">\s*([\s\S]*?)\s*<svg/i);
		let title = titleMatch ? stripHtml(titleMatch[1]) : "";
		if (!title) {
			const titleMatch2 = card.match(/<h2\s+class="card__title">([\s\S]*?)<\/h2>/i);
			title = titleMatch2 ? stripHtml(titleMatch2[1]) : "";
		}
		if (!title) continue;

		// Date from <time class="card__date" datetime="...">display text</time>
		let startDate: Date | undefined;
		const timeMatch = card.match(
			/<time\s[^>]*class="card__date[^"]*"[^>]*>\s*([\s\S]*?)\s*<\/time>/i,
		);
		if (timeMatch) {
			const dateText = stripHtml(timeMatch[1]);
			// Parse "13 mrt 2026" format
			const m = dateText.match(/(\d{1,2})\s+(\w+)\s+(\d{4})/);
			if (m) {
				const day = Number.parseInt(m[1], 10);
				const monthStr = m[2].toLowerCase();
				const year = Number.parseInt(m[3], 10);
				const month = DUTCH_MONTHS[monthStr];
				if (month !== undefined) {
					startDate = new Date(year, month, day);
				}
			}
		}

		// Category from span.card__category
		const catMatch = card.match(/<span\s+class="card__category[^"]*">\s*([\s\S]*?)\s*<\/span>/i);
		const category = catMatch ? stripHtml(catMatch[1]) : "";

		// Location from card__description → "Locatie" heading
		let location: string | undefined;
		const locMatch = card.match(/Locatie<\/h3>\s*([\s\S]*?)(?:<br|<h3|<\/div)/i);
		if (locMatch) {
			location = stripHtml(locMatch[1]).trim();
		}

		// Price
		let price = "";
		const priceMatch = card.match(/info-tile-list__item__price[^>]*>([\s\S]*?)<\/span>/i);
		if (priceMatch) {
			price = stripHtml(priceMatch[1]).trim();
		}

		// Link from card__subscribe button
		const linkMatch = card.match(
			/<a\s[^>]*href="(\/[^"]+)"[^>]*class="[^"]*card__subscribe[^"]*"/i,
		);
		const path = linkMatch ? linkMatch[1] : undefined;

		// Image
		const imgMatch = card.match(/<img\s[^>]*src="([^"]+)"[^>]*class="[^"]*card__img[^"]*"/i);
		const imageUrl = imgMatch ? imgMatch[1] : undefined;

		// Generate slug from path
		const slug = path
			? path.replace(/^\/|\/$/g, "").replace(/\//g, "-")
			: title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

		// Build description
		const descParts = [
			category ? `Type: ${category}` : "",
			location ? `Locatie: ${location}` : "",
			price ? `Prijs: ${price}` : "",
		].filter(Boolean);

		items.push({
			externalId: `voka-${slug}`,
			title,
			description: descParts.join(" | "),
			imageUrl,
			eventStartDate: startDate,
			eventLocation: location,
			externalUrl: path ? `https://www.voka.be${path}` : undefined,
			publishedAt: startDate,
		});
	}

	return items;
}
