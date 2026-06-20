import Database from "better-sqlite3";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

/**
 * Mirrors the richness expression + tiebreakers in `bedrijvengids-sort.ts`.
 *
 * The bug this guards against: the server-rendered bedrijvengids page and the
 * infinite-scroll API used DIFFERENT browse orders (richness vs. a daily random
 * shuffle), so appending API page 2 onto server page 1 produced duplicates and
 * skips. The fix unifies both on this single, fully-deterministic total order.
 * These tests assert exactly that property: stable pagination with no overlap.
 */
const RICHNESS = `(
	(CASE WHEN claimed_by IS NOT NULL THEN 4 ELSE 0 END) +
	(CASE WHEN long_description IS NOT NULL AND long_description != '' THEN 3 ELSE 0 END) +
	(CASE WHEN logo_url IS NOT NULL AND logo_url != '' THEN 2 ELSE 0 END) +
	(CASE WHEN website IS NOT NULL AND website != '' THEN 1 ELSE 0 END) +
	(CASE WHEN email IS NOT NULL AND email != '' THEN 1 ELSE 0 END) +
	(CASE WHEN phone IS NOT NULL AND phone != '' THEN 1 ELSE 0 END)
)`;
const ORDER = `ORDER BY ${RICHNESS} DESC, name ASC, id ASC`;

let db: Database.Database;

beforeAll(() => {
	db = new Database(":memory:");
	db.exec(`CREATE TABLE businesses (
		id INTEGER PRIMARY KEY, name TEXT, claimed_by INTEGER, long_description TEXT,
		logo_url TEXT, website TEXT, email TEXT, phone TEXT
	)`);
	const insert = db.prepare(
		`INSERT INTO businesses (id,name,claimed_by,long_description,logo_url,website,email,phone)
		 VALUES (?,?,?,?,?,?,?,?)`,
	);
	// Spread of richness; several rows share a score to exercise the name/id tiebreakers.
	const rows: Array<[number, string, number | null, ...(string | null)[]]> = [
		[1, "Alpha", null, null, null, null, null, null], // richness 0
		[2, "Bravo", 5, "desc", "logo", "w", "e", "p"], // richness 12
		[3, "Charlie", null, "desc", null, null, null, null], // 3
		[4, "Delta", null, null, null, "w", null, null], // 1
		[5, "Echo", 7, "desc", "logo", "w", "e", "p"], // 12 (ties Bravo)
		[6, "Foxtrot", null, null, null, null, null, null], // 0 (ties Alpha)
		[7, "Golf", null, "desc", null, null, null, null], // 3 (ties Charlie)
		[8, "Hotel", null, null, "logo", null, null, null], // 2
		[9, "India", 2, "desc", "logo", null, "e", null], // 4+3+2+1 = 10
		[10, "Juliet", null, null, null, null, null, "p"], // 1
	];
	for (const r of rows) insert.run(...r);
});

afterAll(() => db.close());

function page(limit: number, offset: number): number[] {
	return (
		db.prepare(`SELECT id FROM businesses ${ORDER} LIMIT ? OFFSET ?`).all(limit, offset) as Array<{
			id: number;
		}>
	).map((r) => r.id);
}

describe("bedrijvengids browse order", () => {
	it("is deterministic across repeated queries", () => {
		expect(page(10, 0)).toEqual(page(10, 0));
	});

	it("paginates without duplicates or skips across the page boundary", () => {
		const PAGE = 4;
		const full = page(100, 0);
		const combined = [...page(PAGE, 0), ...page(PAGE, PAGE)];
		// No row appears twice across the page-1 → page-2 boundary
		expect(new Set(combined).size).toBe(combined.length);
		// page1 + page2 is exactly the first 2*PAGE of the full ordering (no skips)
		expect(combined).toEqual(full.slice(0, PAGE * 2));
	});

	it("surfaces richer profiles first and breaks ties alphabetically", () => {
		const order = page(100, 0);
		// The two richest (Bravo & Echo, score 12) come first
		expect(order.slice(0, 2).sort((a, b) => a - b)).toEqual([2, 5]);
		// Equal richness (Alpha & Foxtrot, score 0) → alphabetical: Alpha before Foxtrot
		expect(order.indexOf(1)).toBeLessThan(order.indexOf(6));
	});
});
