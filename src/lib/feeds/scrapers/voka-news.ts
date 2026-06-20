import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;
const MAX_PAGES = 5;

/**
 * Scrape news articles from Voka.be (Drupal) filtered for Mechelen-Kempen region.
 * Region filter: region[0]=390 (Mechelen-Kempen).
 *
 * HTML structure per card:
 *   <article class="node node--type-article node--view-mode-teaser card js-clickthrough">
 *     <div class="card__header">
 *       <img src="..." loading="lazy" class="card__img">
 *     </div>
 *     <div class="card__content">
 *       <div class="card__details">
 *         <span class="card__category card__detail--label">Nieuws</span>
 *         <time class="card__date card__detail--label" datetime="2026-03-05">5 mrt 2026</time>
 *       </div>
 *       <div class="card__content--inner">
 *         <h3 class="card__title">Title text <svg>...</svg></h3>
 *         <div class="card__description"><p>...</p></div>
 *         <div class="card__actions">
 *           <a class="js-clickthrough__target" href="/mechelen-kempen/nieuws/slug">Lees meer</a>
 *         </div>
 *       </div>
 *     </div>
 *   </article>
 */
export async function scrapeVokaNews(baseUrl: string): Promise<ParsedFeedItem[]> {
	const allItems: ParsedFeedItem[] = [];

	for (let page = 0; page < MAX_PAGES; page++) {
		const url = new URL(baseUrl);
		if (page > 0) url.searchParams.set("page", String(page));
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

		const items = parseVokaNewsPage(html);
		if (items.length === 0) break;

		allItems.push(...items);

		if (!html.includes(`page=${page + 1}`)) break;
	}

	return allItems;
}

function parseVokaNewsPage(html: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];

	// Split on <article> boundaries — cards use node--type-article
	const articles = html.split(/<article\s[^>]*node--type-article[^>]*>/i);

	for (let i = 1; i < articles.length; i++) {
		const card = articles[i].split(/<\/article>/)[0];

		// Title from h3.card__title (text before <svg>)
		const titleMatch =
			card.match(/<h3\s+class="card__title">\s*([\s\S]*?)\s*<svg/i) ||
			card.match(/<h3\s+class="card__title">([\s\S]*?)<\/h3>/i);
		const title = titleMatch ? stripHtml(titleMatch[1]) : "";
		if (!title) continue;

		// Date from <time datetime="YYYY-MM-DD">
		let publishedAt: Date | undefined;
		const datetimeMatch = card.match(/<time\s[^>]*datetime="(\d{4}-\d{2}-\d{2})"[^>]*>/i);
		if (datetimeMatch) {
			publishedAt = new Date(`${datetimeMatch[1]}T00:00:00`);
		}

		// Category from span.card__category
		const catMatch = card.match(/<span\s+class="card__category[^"]*">\s*([\s\S]*?)\s*<\/span>/i);
		const category = catMatch ? stripHtml(catMatch[1]) : "";

		// Link from js-clickthrough__target anchor
		const linkMatch =
			card.match(/<a\s[^>]*class="[^"]*js-clickthrough__target[^"]*"[^>]*href="(\/[^"]+)"/i) ||
			card.match(/<a\s[^>]*href="(\/[^"]*\/nieuws\/[^"]+)"/i);
		const path = linkMatch ? linkMatch[1] : undefined;

		// Image from img.card__img (regular src, not lazy-loaded data-src)
		const imgMatch =
			card.match(/<img\s[^>]*class="card__img"[^>]*src="([^"]+)"/i) ||
			card.match(/<img\s[^>]*src="([^"]+)"[^>]*class="[^"]*card__img[^"]*"/i);
		let imageUrl: string | undefined;
		if (imgMatch) {
			imageUrl = imgMatch[1].startsWith("/") ? `https://www.voka.be${imgMatch[1]}` : imgMatch[1];
		}

		// Description from card__description
		let description = "";
		const descMatch = card.match(/card__description[^>]*>([\s\S]*?)<\/div>/i);
		if (descMatch) {
			description = stripHtml(descMatch[1]);
		}

		const slug = path
			? path.replace(/^\/|\/$/g, "").replace(/\//g, "-")
			: title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

		const descParts = [category ? `Type: ${category}` : "", description].filter(Boolean);

		items.push({
			externalId: `voka-news-${slug}`,
			title,
			description: descParts.join(" | "),
			imageUrl,
			publishedAt,
			externalUrl: path ? `https://www.voka.be${path}` : undefined,
		});
	}

	return items;
}
