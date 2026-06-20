import { stripHtml } from "@/lib/text-utils";
import type { ParsedFeedItem } from "../parser";

const FETCH_TIMEOUT = 15_000;

/**
 * Scrape events from Citycentrum Veldhoven (citycentrum.nl).
 * Events are embedded in __NEXT_DATA__ JSON within the page source.
 */
export async function scrapeCitycentrumEvents(baseUrl: string): Promise<ParsedFeedItem[]> {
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

	return parseNextData(html);
}

interface ChainelsEvent {
	ID?: number;
	title?: { rendered?: string } | string;
	slug?: string;
	post_date?: string;
	content?: { rendered?: string } | string;
	acf?: Record<string, unknown>;
}

/**
 * Extract events from __NEXT_DATA__ JSON embedded in the page.
 * Path: props.pageProps.acf.sections[N].events.future[]
 */
function parseNextData(html: string): ParsedFeedItem[] {
	const match = html.match(/__NEXT_DATA__[^>]*>([\s\S]*?)<\/script>/);
	if (!match?.[1]) return [];

	let data: Record<string, unknown>;
	try {
		data = JSON.parse(match[1]);
	} catch {
		return [];
	}

	// Navigate to events — they're in acf.sections[].events.future
	const pageProps = (data.props as Record<string, unknown>)?.pageProps as Record<string, unknown>;
	if (!pageProps?.acf) return [];

	const acf = pageProps.acf as Record<string, unknown>;
	const sections = acf.sections as Array<Record<string, unknown>>;
	if (!Array.isArray(sections)) return [];

	const allEvents: ChainelsEvent[] = [];

	for (const section of sections) {
		const events = section.events as Record<string, ChainelsEvent[]> | undefined;
		if (!events) continue;
		if (Array.isArray(events.future)) allEvents.push(...events.future);
		if (Array.isArray(events.active)) allEvents.push(...events.active);
	}

	const items: ParsedFeedItem[] = [];

	for (const event of allEvents) {
		const title =
			typeof event.title === "object" && event.title?.rendered
				? event.title.rendered
				: typeof event.title === "string"
					? event.title
					: "";
		if (!title) continue;

		// Parse date from post_date (format: "2026-03-28 00:00:00")
		let startDate: Date | undefined;
		if (event.post_date) {
			const d = new Date(event.post_date.replace(" ", "T"));
			if (!Number.isNaN(d.getTime())) startDate = d;
		}

		// Extract description from content.rendered
		let description = "";
		const contentStr =
			typeof event.content === "object" && event.content?.rendered
				? event.content.rendered
				: typeof event.content === "string"
					? event.content
					: "";
		if (contentStr) {
			description = stripHtml(contentStr).slice(0, 500);
		}

		const id = event.ID || event.slug || title.toLowerCase().replace(/[^a-z0-9]+/g, "-");

		items.push({
			externalId: `citycentrum-${id}`,
			title: stripHtml(title),
			description,
			eventStartDate: startDate,
			eventLocation: "Veldhoven",
			externalUrl: event.slug
				? `https://citycentrum.nl/single?slug=${event.slug}&type=event`
				: undefined,
			publishedAt: startDate,
		});
	}

	return items;
}
