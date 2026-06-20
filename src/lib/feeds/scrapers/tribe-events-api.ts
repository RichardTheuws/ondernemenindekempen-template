import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;
const MAX_PAGES = 5;

interface TribeEvent {
	id: number;
	slug: string;
	title: string;
	description: string;
	start_date: string;
	end_date: string;
	url: string;
	cost: string;
	venue?: {
		venue: string;
		address: string;
		city: string;
		country: string;
	};
	image?: {
		url: string;
	};
	categories?: Array<{
		name: string;
	}>;
}

interface TribeResponse {
	events: TribeEvent[];
	total_pages: number;
	total: number;
}

/**
 * Scrape events from sites using The Events Calendar WordPress plugin.
 * Uses the Tribe Events REST API v1 at /wp-json/tribe/events/v1/events.
 */
export async function scrapeTribeEventsApi(baseUrl: string): Promise<ParsedFeedItem[]> {
	const allItems: ParsedFeedItem[] = [];
	const origin = new URL(baseUrl).origin;
	const apiUrl = `${origin}/wp-json/tribe/events/v1/events`;

	for (let page = 1; page <= MAX_PAGES; page++) {
		const url = `${apiUrl}?page=${page}&per_page=50&start_date=now`;

		const controller = new AbortController();
		const timeout = setTimeout(() => controller.abort(), FETCH_TIMEOUT);

		let data: TribeResponse;
		try {
			const response = await fetch(url, {
				signal: controller.signal,
				headers: { "User-Agent": "OndernemenInDeKempen/1.0 (feed aggregator)" },
			});
			clearTimeout(timeout);
			if (!response.ok) break;
			data = (await response.json()) as TribeResponse;
		} catch {
			clearTimeout(timeout);
			break;
		}

		if (!data.events || data.events.length === 0) break;

		for (const event of data.events) {
			const location = event.venue
				? [event.venue.venue, event.venue.city].filter(Boolean).join(", ")
				: undefined;

			allItems.push({
				externalId: `tribe-${event.id}`,
				title: stripHtml(event.title),
				description: stripHtml(event.description).slice(0, 500),
				imageUrl: event.image?.url,
				eventStartDate: new Date(event.start_date),
				eventEndDate: new Date(event.end_date),
				eventLocation: location,
				externalUrl: event.url,
				publishedAt: new Date(event.start_date),
			});
		}

		if (page >= data.total_pages) break;
	}

	return allItems;
}
