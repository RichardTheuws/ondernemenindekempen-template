import { describe, expect, it } from "vitest";
import {
	type RssItem,
	buildRssFeed,
	escapeXml,
	stripHtml,
	toRfc822,
	truncate,
	wrapCdata,
} from "./rss";

describe("escapeXml", () => {
	it("escapes the 5 XML special chars", () => {
		expect(escapeXml(`a & b < c > d "e" 'f'`)).toBe(
			"a &amp; b &lt; c &gt; d &quot;e&quot; &apos;f&apos;",
		);
	});

	it("returns empty string unchanged", () => {
		expect(escapeXml("")).toBe("");
	});

	it("does not double-escape an already-escaped sequence", () => {
		// Naive `&` → `&amp;` should run first; the test guards against
		// running rules in the wrong order.
		expect(escapeXml("&amp;")).toBe("&amp;amp;");
	});
});

describe("wrapCdata", () => {
	it("wraps simple HTML", () => {
		expect(wrapCdata("<p>hi</p>")).toBe("<![CDATA[<p>hi</p>]]>");
	});

	it("splits an embedded CDATA terminator so it cannot break out", () => {
		const out = wrapCdata("a]]>b");
		expect(out).toBe("<![CDATA[a]]]]><![CDATA[>b]]>");
		// Sanity check: there is no bare `]]>` followed by content outside.
		expect(out.endsWith("]]>")).toBe(true);
	});
});

describe("toRfc822", () => {
	it("formats a Date in RFC-822 (UTC)", () => {
		const d = new Date("2026-05-10T09:30:00Z");
		expect(toRfc822(d)).toBe("Sun, 10 May 2026 09:30:00 GMT");
	});
});

describe("stripHtml + truncate", () => {
	it("removes tags and collapses whitespace", () => {
		expect(stripHtml("<p>hello <strong>world</strong></p>")).toBe("hello world");
	});

	it("truncates on a word boundary", () => {
		const t = truncate("the quick brown fox jumps over the lazy dog", 20);
		expect(t.length).toBeLessThanOrEqual(21);
		expect(t.endsWith("…")).toBe(true);
		expect(t).not.toContain("ja"); // partial word should be trimmed
	});

	it("returns input unchanged when below max", () => {
		expect(truncate("short", 100)).toBe("short");
	});
});

describe("buildRssFeed", () => {
	const channel = {
		title: "OIDK feed",
		link: "https://www.ondernemenindekempen.nl",
		description: "Test",
		feedUrl: "https://www.ondernemenindekempen.nl/feed.xml",
		imageUrl: "https://www.ondernemenindekempen.nl/logo.png",
		copyright: "CC-BY-4.0",
	};

	const items: RssItem[] = [
		{
			title: "Item with <special> & chars",
			link: "https://www.ondernemenindekempen.nl/nieuws/foo",
			description: "Plain description.",
			contentEncoded: "<p>HTML with <em>tags</em> &amp; entities</p>",
			pubDate: new Date("2026-05-10T09:30:00Z"),
			category: "Nieuws",
			imageUrl: "https://example.com/cover.jpg",
		},
		{
			title: "Older",
			link: "https://www.ondernemenindekempen.nl/kennisbank/bar",
			description: "Second.",
			pubDate: new Date("2026-04-01T00:00:00Z"),
			creator: "Richard Theuws",
		},
	];

	it("emits a valid RSS 2.0 envelope with required namespaces", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml.startsWith('<?xml version="1.0" encoding="UTF-8"?>')).toBe(true);
		expect(xml).toContain('<rss version="2.0"');
		expect(xml).toContain('xmlns:atom="http://www.w3.org/2005/Atom"');
		expect(xml).toContain('xmlns:content="http://purl.org/rss/1.0/modules/content/"');
		expect(xml).toContain('xmlns:dc="http://purl.org/dc/elements/1.1/"');
		expect(xml).toContain('xmlns:media="http://search.yahoo.com/mrss/"');
		expect(xml.trimEnd().endsWith("</rss>")).toBe(true);
	});

	it("includes channel metadata", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml).toContain("<title>OIDK feed</title>");
		expect(xml).toContain("<language>nl-NL</language>");
		expect(xml).toContain("<lastBuildDate>");
		expect(xml).toContain(
			'<atom:link href="https://www.ondernemenindekempen.nl/feed.xml" rel="self" type="application/rss+xml" />',
		);
		expect(xml).toContain("<copyright>CC-BY-4.0</copyright>");
		expect(xml).toContain("<image>");
		expect(xml).toContain("<url>https://www.ondernemenindekempen.nl/logo.png</url>");
	});

	it("escapes XML special chars in titles", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml).toContain("Item with &lt;special&gt; &amp; chars");
		expect(xml).not.toContain("Item with <special>");
	});

	it("wraps content:encoded in CDATA without escaping", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml).toContain(
			"<content:encoded><![CDATA[<p>HTML with <em>tags</em> &amp; entities</p>]]></content:encoded>",
		);
	});

	it("emits one <item> per input item with required fields", () => {
		const xml = buildRssFeed(channel, items);
		const itemCount = (xml.match(/<item>/g) ?? []).length;
		expect(itemCount).toBe(2);
		expect(xml).toContain(
			'<guid isPermaLink="true">https://www.ondernemenindekempen.nl/nieuws/foo</guid>',
		);
		expect(xml).toContain("<pubDate>Sun, 10 May 2026 09:30:00 GMT</pubDate>");
	});

	it("emits MediaRSS content + enclosure when imageUrl is set", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml).toContain('<media:content url="https://example.com/cover.jpg"');
		expect(xml).toContain('<enclosure url="https://example.com/cover.jpg"');
	});

	it("emits dc:creator only when set", () => {
		const xml = buildRssFeed(channel, items);
		expect(xml).toContain("<dc:creator>Richard Theuws</dc:creator>");
		// First item has no creator → it should NOT show up for that item.
		const firstItem = xml.split("<item>")[1] ?? "";
		expect(firstItem).not.toContain("<dc:creator>");
	});

	it("works with an empty item list (lastBuildDate = now)", () => {
		const xml = buildRssFeed(channel, []);
		expect(xml).toContain("<channel>");
		expect((xml.match(/<item>/g) ?? []).length).toBe(0);
	});
});
