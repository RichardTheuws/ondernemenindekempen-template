import type { ParsedFeedItem } from "../parser";
import { scrapeCitycentrumEvents } from "./citycentrum-events";
import { scrapeMetalBCEvents } from "./metalbc-events";
import { scrapeMKBEindhoven } from "./mkb-eindhoven";
import { scrapeOdooEvents } from "./odoo-events";
import { scrapeTribeEventsApi } from "./tribe-events-api";
import { scrapeVokaEvents } from "./voka-events";
import { scrapeVokaNews } from "./voka-news";

type ScraperFn = (baseUrl: string) => Promise<ParsedFeedItem[]>;

/**
 * URL pattern → scraper function registry.
 * Patterns are matched against the feed source URL.
 */
const SCRAPER_REGISTRY: Array<{ pattern: RegExp; scraper: ScraperFn }> = [
	{ pattern: /\.odoo\.com\/event/i, scraper: scrapeOdooEvents },
	{ pattern: /metalbc\.com\/events/i, scraper: scrapeMetalBCEvents },
	{ pattern: /mkbeindhoven\.nl\/activiteiten/i, scraper: scrapeMKBEindhoven },
	{ pattern: /sector55\.nl/i, scraper: scrapeTribeEventsApi },
	{ pattern: /citycentrum\.nl/i, scraper: scrapeCitycentrumEvents },
	{ pattern: /voka\.be\/activiteiten/i, scraper: scrapeVokaEvents },
	{ pattern: /voka\.be\/nieuws/i, scraper: scrapeVokaNews },
];

/**
 * Find the appropriate scraper for a given URL.
 * Returns null if no scraper matches.
 */
export function getScraperForUrl(url: string): ScraperFn | null {
	for (const entry of SCRAPER_REGISTRY) {
		if (entry.pattern.test(url)) return entry.scraper;
	}
	return null;
}
