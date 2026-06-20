import { getGscOverview, gscDateWindow } from "@/lib/gsc-client";
import Database from "better-sqlite3";
import { describe, expect, it } from "vitest";

function makeDb(): Database.Database {
	const db = new Database(":memory:");
	db.exec(`
		CREATE TABLE gsc_queries_daily (
			id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL DEFAULT 'gsc',
			date TEXT NOT NULL, query TEXT NOT NULL, clicks INTEGER NOT NULL DEFAULT 0,
			impressions INTEGER NOT NULL DEFAULT 0, ctr REAL NOT NULL DEFAULT 0,
			position REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0
		);
		CREATE TABLE gsc_pages_daily (
			id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL DEFAULT 'gsc',
			date TEXT NOT NULL, page TEXT NOT NULL, clicks INTEGER NOT NULL DEFAULT 0,
			impressions INTEGER NOT NULL DEFAULT 0, ctr REAL NOT NULL DEFAULT 0,
			position REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0
		);
		CREATE TABLE gsc_totals_daily (
			id INTEGER PRIMARY KEY AUTOINCREMENT, provider TEXT NOT NULL DEFAULT 'gsc',
			date TEXT NOT NULL, clicks INTEGER NOT NULL DEFAULT 0,
			impressions INTEGER NOT NULL DEFAULT 0, ctr REAL NOT NULL DEFAULT 0,
			position REAL NOT NULL DEFAULT 0, created_at INTEGER NOT NULL DEFAULT 0
		);
		CREATE TABLE gsc_ingest_state (
			provider TEXT PRIMARY KEY, last_run_at INTEGER, last_status TEXT,
			last_message TEXT, last_data_date TEXT
		);
	`);
	return db;
}

describe("gscDateWindow", () => {
	it("honours the 2-day data lag and inclusive range", () => {
		const { startDate, endDate } = gscDateWindow(28, new Date("2026-05-25T10:00:00Z"));
		expect(endDate).toBe("2026-05-23"); // today minus 2-day lag
		expect(startDate).toBe("2026-04-26"); // 28 days inclusive => end - 27
	});

	it("handles a 7-day window", () => {
		const { startDate, endDate } = gscDateWindow(7, new Date("2026-05-25T00:00:00Z"));
		expect(endDate).toBe("2026-05-23");
		expect(startDate).toBe("2026-05-17");
	});
});

describe("getGscOverview", () => {
	it("aggregates totals, top lists and weekly trend from the daily tables", () => {
		const db = makeDb();
		const { endDate } = gscDateWindow(28);
		db.prepare(
			"INSERT INTO gsc_queries_daily (provider,date,query,clicks,impressions,ctr,position,created_at) VALUES (?,?,?,?,?,?,?,0)",
		).run("gsc", endDate, "bedrijvengids kempen", 10, 100, 0.1, 1.5);
		db.prepare(
			"INSERT INTO gsc_queries_daily (provider,date,query,clicks,impressions,ctr,position,created_at) VALUES (?,?,?,?,?,?,?,0)",
		).run("gsc", endDate, "ondernemers eersel", 2, 50, 0.04, 6);
		db.prepare(
			"INSERT INTO gsc_pages_daily (provider,date,page,clicks,impressions,ctr,position,created_at) VALUES (?,?,?,?,?,?,?,0)",
		).run("gsc", endDate, "https://www.ondernemenindekempen.nl/", 12, 150, 0.08, 3);
		// Exact totals live in gsc_totals_daily (date-only dimension, not the capped tables).
		db.prepare(
			"INSERT INTO gsc_totals_daily (provider,date,clicks,impressions,ctr,position,created_at) VALUES (?,?,?,?,?,?,0)",
		).run("gsc", endDate, 12, 150, 0.08, 3);

		const o = getGscOverview(28, db);
		expect(o.hasData).toBe(true);
		expect(o.totals.clicks).toBe(12);
		expect(o.totals.impressions).toBe(150);
		expect(o.topQueries).toHaveLength(2);
		expect(o.topQueries[0].key).toBe("bedrijvengids kempen");
		expect(o.topPages[0].key).toContain("ondernemenindekempen.nl");
		expect(o.weekly.length).toBeGreaterThan(0);
	});

	it("reports no data on an empty database", () => {
		const o = getGscOverview(28, makeDb());
		expect(o.hasData).toBe(false);
		expect(o.totals.clicks).toBe(0);
		expect(o.topQueries).toHaveLength(0);
	});
});
