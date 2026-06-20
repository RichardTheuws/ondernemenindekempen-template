import { stripHtml } from "@/lib/text-utils";
import { XMLParser } from "fast-xml-parser";
import { decodeHtmlEntities } from "./html-entities";

export interface ParsedFeedItem {
	externalId: string;
	title: string;
	description: string;
	content?: string;
	imageUrl?: string;
	publishedAt?: Date;
	eventStartDate?: Date;
	eventEndDate?: Date;
	eventLocation?: string;
	externalUrl?: string;
}

const xmlParser = new XMLParser({
	ignoreAttributes: false,
	attributeNamePrefix: "@_",
});

export function parseRss(xml: string): ParsedFeedItem[] {
	const parsed = xmlParser.parse(xml);
	const channel = parsed?.rss?.channel;
	if (!channel) return [];

	const items = Array.isArray(channel.item) ? channel.item : channel.item ? [channel.item] : [];

	return items.map((item: Record<string, unknown>) => {
		const guid = item.guid
			? typeof item.guid === "object"
				? ((item.guid as Record<string, unknown>)["#text"] ?? "")
				: String(item.guid)
			: String(item.link ?? "");

		let imageUrl: string | undefined;
		if (item.enclosure && typeof item.enclosure === "object") {
			const enc = item.enclosure as Record<string, unknown>;
			if (String(enc["@_type"] ?? "").startsWith("image/")) {
				imageUrl = String(enc["@_url"] ?? "");
			}
		}

		// Fallback chain: <media:thumbnail>, <media:content>, <image><url>
		if (!imageUrl) {
			imageUrl = extractMediaImage(item) ?? extractAtomImage(item);
		}

		return {
			externalId: String(guid),
			title: decodeHtmlEntities(String(item.title ?? "Untitled")),
			description: decodeHtmlEntities(stripHtml(String(item.description ?? ""))),
			content: item["content:encoded"] ? String(item["content:encoded"]) : undefined,
			imageUrl,
			publishedAt: item.pubDate ? new Date(String(item.pubDate)) : undefined,
			externalUrl: item.link ? String(item.link) : undefined,
		};
	});
}

/**
 * Extract image URL from MediaRSS tags (<media:thumbnail>, <media:content>).
 * fast-xml-parser flattens prefixed tags as "media:thumbnail".
 */
function extractMediaImage(item: Record<string, unknown>): string | undefined {
	const candidates = ["media:thumbnail", "media:content"];
	for (const key of candidates) {
		const node = item[key];
		if (!node) continue;

		const first = Array.isArray(node) ? node[0] : node;
		if (!first) continue;

		if (typeof first === "object") {
			const url = (first as Record<string, unknown>)["@_url"];
			if (url) {
				const type = String((first as Record<string, unknown>)["@_type"] ?? "");
				// media:content can also wrap video — only accept image/* or unknown.
				if (!type || type.startsWith("image/")) return String(url);
			}
		} else if (typeof first === "string") {
			return first;
		}
	}
	return undefined;
}

/**
 * Extract image from Atom-style <image><url>...</url></image> child node.
 * Some RSS feeds also use this at the item level.
 */
function extractAtomImage(item: Record<string, unknown>): string | undefined {
	const img = item.image;
	if (!img) return undefined;

	if (typeof img === "string") return img;
	if (typeof img === "object") {
		const obj = img as Record<string, unknown>;
		if (obj.url) return String(obj.url);
		if (obj["#text"]) return String(obj["#text"]);
	}
	return undefined;
}

export function parseAtom(xml: string): ParsedFeedItem[] {
	const parsed = xmlParser.parse(xml);
	const feed = parsed?.feed;
	if (!feed) return [];

	const entries = Array.isArray(feed.entry) ? feed.entry : feed.entry ? [feed.entry] : [];

	return entries.map((entry: Record<string, unknown>) => {
		const id = String(entry.id ?? "");
		let link = "";
		if (entry.link) {
			if (Array.isArray(entry.link)) {
				const alt = (entry.link as Record<string, unknown>[]).find(
					(l) => l["@_rel"] === "alternate" || !l["@_rel"],
				);
				link = String((alt ?? entry.link[0])?.["@_href"] ?? "");
			} else if (typeof entry.link === "object") {
				link = String((entry.link as Record<string, unknown>)["@_href"] ?? "");
			}
		}

		const content = entry.content
			? typeof entry.content === "object"
				? String((entry.content as Record<string, unknown>)["#text"] ?? "")
				: String(entry.content)
			: undefined;

		const summary = entry.summary
			? typeof entry.summary === "object"
				? String((entry.summary as Record<string, unknown>)["#text"] ?? "")
				: String(entry.summary)
			: "";

		return {
			externalId: id || link,
			title: decodeHtmlEntities(String(entry.title ?? "Untitled")),
			description: decodeHtmlEntities(stripHtml(summary)),
			content,
			publishedAt: entry.published
				? new Date(String(entry.published))
				: entry.updated
					? new Date(String(entry.updated))
					: undefined,
			externalUrl: link || undefined,
		};
	});
}

export function parseIcal(ics: string): ParsedFeedItem[] {
	const items: ParsedFeedItem[] = [];
	const vevents = ics.split("BEGIN:VEVENT");

	for (let i = 1; i < vevents.length; i++) {
		const block = vevents[i].split("END:VEVENT")[0];
		const props = parseIcalProps(block);

		const uid = props.UID ?? `event-${i}`;
		const summary = props.SUMMARY ?? "Untitled";
		const description = props.DESCRIPTION?.replace(/\\n/g, "\n").replace(/\\,/g, ",") ?? "";
		const location = props.LOCATION?.replace(/\\,/g, ",");
		const url = props.URL;

		let startDate: Date | undefined;
		let endDate: Date | undefined;

		if (props.DTSTART) startDate = parseIcalDate(props.DTSTART);
		if (props.DTEND) endDate = parseIcalDate(props.DTEND);

		items.push({
			externalId: uid,
			title: summary,
			description: stripHtml(description),
			eventStartDate: startDate,
			eventEndDate: endDate,
			eventLocation: location,
			externalUrl: url,
			publishedAt: startDate,
		});
	}

	return items;
}

export function parseFeed(
	content: string,
	type: "rss" | "atom" | "ical" | "scraper",
	scraperFn?: (html: string) => ParsedFeedItem[],
): ParsedFeedItem[] {
	switch (type) {
		case "rss":
			return parseRss(content);
		case "atom":
			return parseAtom(content);
		case "ical":
			return parseIcal(content);
		case "scraper":
			if (!scraperFn) throw new Error("Scraper function required for scraper feed type");
			return scraperFn(content);
	}
}

function parseIcalProps(block: string): Record<string, string> {
	const props: Record<string, string> = {};
	// Unfold continuation lines
	const unfolded = block.replace(/\r?\n[ \t]/g, "");
	const lines = unfolded.split(/\r?\n/);

	for (const line of lines) {
		const colonIdx = line.indexOf(":");
		if (colonIdx === -1) continue;

		let key = line.slice(0, colonIdx);
		const value = line.slice(colonIdx + 1);

		// Strip parameters (e.g., DTSTART;VALUE=DATE:20261225 -> DTSTART)
		const semiIdx = key.indexOf(";");
		if (semiIdx !== -1) key = key.slice(0, semiIdx);

		props[key.trim()] = value.trim();
	}

	return props;
}

function parseIcalDate(value: string): Date | undefined {
	// Formats: 20261225, 20261225T180000, 20261225T180000Z
	const cleaned = value.replace(/[^0-9TZ]/g, "");

	if (cleaned.length === 8) {
		return new Date(`${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-${cleaned.slice(6, 8)}`);
	}

	if (cleaned.length >= 15) {
		const iso = `${cleaned.slice(0, 4)}-${cleaned.slice(4, 6)}-${cleaned.slice(6, 8)}T${cleaned.slice(9, 11)}:${cleaned.slice(11, 13)}:${cleaned.slice(13, 15)}${cleaned.endsWith("Z") ? "Z" : ""}`;
		return new Date(iso);
	}

	return undefined;
}
