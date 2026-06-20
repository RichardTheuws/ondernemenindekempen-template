/**
 * Integration test for the cross-source title-signature dedupe path in
 * `fetchSingleFeed`. Uses an in-memory SQLite + drizzle instance via vi.mock
 * on `@/lib/db`, so the full insert-or-skip pipeline runs without touching
 * the real database.
 *
 * NB: `fetchSingleFeed` is not exported. We exercise it through
 * `fetchAllFeeds`, which iterates over active sources whose `lastFetchedAt`
 * is overdue. Setup seeds two sources, each with a stub network response,
 * and we verify which items end up in `feed_items`.
 */

import Database from "better-sqlite3";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as schema from "../db/schema";

// --- In-memory DB ---------------------------------------------------------
const memdb = new Database(":memory:");
memdb.pragma("foreign_keys = ON");

memdb.exec(`
	CREATE TABLE feed_sources (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		name TEXT NOT NULL,
		url TEXT NOT NULL,
		feed_type TEXT NOT NULL,
		entity_type TEXT,
		entity_id INTEGER,
		status TEXT NOT NULL DEFAULT 'active',
		last_fetched_at INTEGER,
		last_error TEXT,
		fetch_interval_minutes INTEGER NOT NULL DEFAULT 10080,
		filter_keywords TEXT,
		target_type TEXT,
		enable_og_image_fallback INTEGER NOT NULL DEFAULT 0,
		consecutive_errors INTEGER NOT NULL DEFAULT 0,
		created_at INTEGER NOT NULL,
		updated_at INTEGER NOT NULL
	);

	CREATE TABLE feed_items (
		id INTEGER PRIMARY KEY AUTOINCREMENT,
		feed_source_id INTEGER NOT NULL REFERENCES feed_sources(id) ON DELETE CASCADE,
		external_id TEXT NOT NULL,
		external_url TEXT,
		title TEXT NOT NULL,
		description TEXT,
		content TEXT,
		image_url TEXT,
		published_at INTEGER,
		event_start_date INTEGER,
		event_end_date INTEGER,
		event_location TEXT,
		status TEXT NOT NULL DEFAULT 'pending',
		approved_by INTEGER,
		decided_at INTEGER,
		target_type TEXT,
		target_id INTEGER,
		raw_data TEXT,
		title_signature TEXT NOT NULL DEFAULT '',
		created_at INTEGER NOT NULL
	);

	CREATE UNIQUE INDEX idx_feed_items_dedup ON feed_items(feed_source_id, external_id);
	CREATE INDEX idx_feed_items_title_sig ON feed_items(title_signature);
`);

const memDrizzle = drizzle(memdb, { schema });

vi.mock("@/lib/db", () => ({ db: memDrizzle, sqlite: memdb }));

// --- Test helpers ---------------------------------------------------------

function resetTables() {
	memdb.exec("DELETE FROM feed_items; DELETE FROM feed_sources;");
}

function seedSource(opts: {
	id: number;
	name: string;
	url: string;
}) {
	const now = Math.floor(Date.now() / 1000);
	memdb
		.prepare(
			`INSERT INTO feed_sources (id, name, url, feed_type, status, last_fetched_at,
			 fetch_interval_minutes, enable_og_image_fallback, created_at, updated_at)
			 VALUES (?, ?, ?, 'rss', 'active', NULL, 10080, 0, ?, ?)`,
		)
		.run(opts.id, opts.name, opts.url, now, now);
}

function rssFor(items: Array<{ guid: string; title: string; link: string; pubDate: string }>) {
	const xmlItems = items
		.map(
			(it) => `
			<item>
				<guid>${it.guid}</guid>
				<title>${it.title}</title>
				<link>${it.link}</link>
				<pubDate>${it.pubDate}</pubDate>
				<description>${"woord ".repeat(60).trim()}</description>
			</item>`,
		)
		.join("");
	return `<?xml version="1.0"?>
		<rss version="2.0"><channel>
			<title>Stub feed</title>
			${xmlItems}
		</channel></rss>`;
}

function mockFetchByUrl(map: Record<string, string>) {
	globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
		const url = typeof input === "string" ? input : input.toString();
		const body = map[url];
		if (body === undefined) {
			throw new Error(`Unmocked URL: ${url}`);
		}
		return new Response(body, {
			status: 200,
			headers: { "content-type": "application/rss+xml" },
		});
	}) as unknown as typeof fetch;
}

const realFetch = globalThis.fetch;

// --- Tests ----------------------------------------------------------------

describe("cross-source title-signature dedupe", () => {
	beforeEach(() => {
		resetTables();
	});

	afterEach(() => {
		globalThis.fetch = realFetch;
		vi.restoreAllMocks();
	});

	it("inserts the first occurrence and skips a same-title item from a different source within 7 days", async () => {
		seedSource({
			id: 1,
			name: "Eindhovens Dagblad",
			url: "https://example.com/ed.rss",
		});
		seedSource({
			id: 2,
			name: "Brabants Dagblad",
			url: "https://example.com/bd.rss",
		});

		const sharedTitle = "Ziekenhuizen overspoeld door griepgolf";
		mockFetchByUrl({
			"https://example.com/ed.rss": rssFor([
				{
					guid: "ed-1",
					title: sharedTitle,
					link: "https://ed.nl/article-1",
					pubDate: new Date().toUTCString(),
				},
			]),
			"https://example.com/bd.rss": rssFor([
				{
					guid: "bd-1",
					title: sharedTitle,
					link: "https://bd.nl/article-1",
					pubDate: new Date().toUTCString(),
				},
			]),
		});

		const { fetchAllFeeds } = await import("./fetcher");
		const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

		const results = await fetchAllFeeds();

		expect(results).toHaveLength(2);
		const edResult = results.find((r) => r.sourceId === 1);
		const bdResult = results.find((r) => r.sourceId === 2);
		expect(edResult?.newItems).toBe(1);
		expect(bdResult?.newItems).toBe(0);

		// One row total in feed_items (the ED one)
		const rows = memdb
			.prepare("SELECT title_signature, feed_source_id FROM feed_items")
			.all() as Array<{ title_signature: string; feed_source_id: number }>;
		expect(rows).toHaveLength(1);
		expect(rows[0].feed_source_id).toBe(1);
		expect(rows[0].title_signature).toBe("ziekenhuizenoverspoelddoorgriepgolf");

		// The skip path logs a warn including the existing source name.
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("duplicate title signature"));
		expect(warn).toHaveBeenCalledWith(expect.stringContaining("Eindhovens Dagblad"));
	});

	it("Nieuwe Oogst algemeen + biologisch with same title → second skipped", async () => {
		seedSource({
			id: 10,
			name: "Nieuwe Oogst Algemeen",
			url: "https://example.com/no-alg.rss",
		});
		seedSource({
			id: 11,
			name: "Nieuwe Oogst Biologisch",
			url: "https://example.com/no-bio.rss",
		});

		const sharedTitle = "Boer Jan stopt na 40 jaar landbouw";
		mockFetchByUrl({
			"https://example.com/no-alg.rss": rssFor([
				{
					guid: "no-alg-1",
					title: sharedTitle,
					link: "https://nieuweoogst.nl/alg/1",
					pubDate: new Date().toUTCString(),
				},
			]),
			"https://example.com/no-bio.rss": rssFor([
				{
					guid: "no-bio-1",
					title: sharedTitle,
					link: "https://nieuweoogst.nl/bio/1",
					pubDate: new Date().toUTCString(),
				},
			]),
		});

		const { fetchAllFeeds } = await import("./fetcher");
		vi.spyOn(console, "warn").mockImplementation(() => {});

		const results = await fetchAllFeeds();

		const algResult = results.find((r) => r.sourceId === 10);
		const bioResult = results.find((r) => r.sourceId === 11);
		expect(algResult?.newItems).toBe(1);
		expect(bioResult?.newItems).toBe(0);

		const count = memdb.prepare("SELECT count(*) as c FROM feed_items").get() as { c: number };
		expect(count.c).toBe(1);
	});
});
