/**
 * RSS 2.0 + MediaRSS feed builder for OIDK syndication.
 *
 * Used by the three feed routes (`/feed.xml`, `/feed-nieuws.xml`,
 * `/feed-kennisbank.xml`). Pure functions — no DB, no I/O — so the
 * routes own the queries and pass plain item arrays in.
 *
 * XML escaping is handled here; callers must NOT pre-escape titles or
 * descriptions. HTML inside `contentEncoded` is wrapped in CDATA.
 *
 * See `docs/seo/2026-05-10/03-syndication-systeem.md` §A.2.
 */

export interface RssItem {
	title: string;
	/** Absolute URL (with https://). */
	link: string;
	/** Plain-text excerpt or first ~200 chars of content. */
	description: string;
	/** Full HTML body — wrapped in CDATA. Optional. */
	contentEncoded?: string;
	/** Date the item was published. */
	pubDate: Date;
	/** Optional category label (e.g. "Nieuws", "Kennisbank", or article category). */
	category?: string;
	/** Optional author name (e.g. "Richard Theuws"). */
	creator?: string;
	/** Optional absolute URL to a hero/feature image. */
	imageUrl?: string;
	/** Optional image width in px (defaults to 1200 if imageUrl is set). */
	imageWidth?: number;
	/** Optional image height in px (defaults to 675 if imageUrl is set). */
	imageHeight?: number;
}

export interface RssChannel {
	title: string;
	link: string;
	description: string;
	/** Self-reference URL — used in `<atom:link rel="self">`. */
	feedUrl: string;
	/** Optional logo URL for the channel `<image>`. */
	imageUrl?: string;
	language?: string;
	/** Optional rights / copyright string (e.g. CC-BY-4.0 license URL). */
	copyright?: string;
}

/**
 * Escape the 5 XML special characters. Use for any text destined for an
 * attribute value or PCDATA outside CDATA. We escape `'` to `&apos;` and
 * `"` to `&quot;` to be safe in attribute contexts.
 */
export function escapeXml(input: string): string {
	return input
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&apos;");
}

/**
 * Wrap arbitrary HTML/text in a CDATA section. Splits on the CDATA-end
 * sequence `]]>` to avoid breaking out — this is the standard RSS escape.
 */
export function wrapCdata(input: string): string {
	if (!input) return "<![CDATA[]]>";
	// Split `]]>` so it can't terminate the CDATA section.
	const safe = input.split("]]>").join("]]]]><![CDATA[>");
	return `<![CDATA[${safe}]]>`;
}

/**
 * Format a Date as RFC 822 (e.g. "Sat, 10 May 2026 09:30:00 +0000").
 * RSS 2.0 requires this format for `<pubDate>` and `<lastBuildDate>`.
 */
export function toRfc822(date: Date): string {
	return date.toUTCString();
}

/**
 * Strip HTML tags from a string for use in `<description>` (which is
 * plain text in RSS 2.0; HTML belongs in `<content:encoded>`).
 */
export function stripHtml(input: string): string {
	return input
		.replace(/<[^>]+>/g, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * Truncate plain text to `max` chars on a word boundary, appending an
 * ellipsis when truncated.
 */
export function truncate(input: string, max = 200): string {
	if (input.length <= max) return input;
	const slice = input.slice(0, max);
	const lastSpace = slice.lastIndexOf(" ");
	const cut = lastSpace > max * 0.5 ? slice.slice(0, lastSpace) : slice;
	return `${cut}…`;
}

function renderImage(channel: RssChannel): string {
	if (!channel.imageUrl) return "";
	return [
		"  <image>",
		`    <url>${escapeXml(channel.imageUrl)}</url>`,
		`    <title>${escapeXml(channel.title)}</title>`,
		`    <link>${escapeXml(channel.link)}</link>`,
		"  </image>",
	].join("\n");
}

function renderItem(item: RssItem): string {
	const parts: string[] = [];
	parts.push("  <item>");
	parts.push(`    <title>${escapeXml(item.title)}</title>`);
	parts.push(`    <link>${escapeXml(item.link)}</link>`);
	parts.push(`    <guid isPermaLink="true">${escapeXml(item.link)}</guid>`);
	parts.push(`    <pubDate>${toRfc822(item.pubDate)}</pubDate>`);
	parts.push(`    <description>${escapeXml(item.description)}</description>`);
	if (item.contentEncoded) {
		parts.push(`    <content:encoded>${wrapCdata(item.contentEncoded)}</content:encoded>`);
	}
	if (item.creator) {
		parts.push(`    <dc:creator>${escapeXml(item.creator)}</dc:creator>`);
	}
	if (item.category) {
		parts.push(`    <category>${escapeXml(item.category)}</category>`);
	}
	if (item.imageUrl) {
		const width = item.imageWidth ?? 1200;
		const height = item.imageHeight ?? 675;
		parts.push(
			`    <media:content url="${escapeXml(item.imageUrl)}" medium="image" width="${width}" height="${height}" />`,
		);
		parts.push(`    <enclosure url="${escapeXml(item.imageUrl)}" type="image/jpeg" length="0" />`);
	}
	parts.push("  </item>");
	return parts.join("\n");
}

/**
 * Build a complete RSS 2.0 XML document with the MediaRSS, Dublin Core
 * and Content namespaces declared. Returns a string ready to ship as
 * `application/rss+xml`.
 */
export function buildRssFeed(channel: RssChannel, items: RssItem[]): string {
	const lastBuild = items.length > 0 ? items[0].pubDate : new Date();
	const language = channel.language ?? "nl-NL";
	const lines: string[] = [];
	lines.push('<?xml version="1.0" encoding="UTF-8"?>');
	lines.push(
		'<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">',
	);
	lines.push("<channel>");
	lines.push(`  <title>${escapeXml(channel.title)}</title>`);
	lines.push(`  <link>${escapeXml(channel.link)}</link>`);
	lines.push(`  <description>${escapeXml(channel.description)}</description>`);
	lines.push(`  <language>${escapeXml(language)}</language>`);
	lines.push(`  <lastBuildDate>${toRfc822(lastBuild)}</lastBuildDate>`);
	lines.push(
		`  <atom:link href="${escapeXml(channel.feedUrl)}" rel="self" type="application/rss+xml" />`,
	);
	if (channel.copyright) {
		lines.push(`  <copyright>${escapeXml(channel.copyright)}</copyright>`);
	}
	const imageBlock = renderImage(channel);
	if (imageBlock) lines.push(imageBlock);
	for (const item of items) {
		lines.push(renderItem(item));
	}
	lines.push("</channel>");
	lines.push("</rss>");
	return lines.join("\n");
}
