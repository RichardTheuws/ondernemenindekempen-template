/**
 * Schema-gedrag voor de ledengraaf (business_associations) — PRD activatie F0/F2.
 * In-memory SQLite met minimale DDL (zoals community-schema.test.ts). Valideert
 * de regels waar de F2-server-actions op steunen: defaults, de partiële UNIQUE
 * index (één actieve koppeling, maar re-add ná soft-delete mag), en FK-cascade.
 */
import Database from "better-sqlite3";
import { beforeEach, describe, expect, it } from "vitest";

function setupTestDb(): Database.Database {
	const db = new Database(":memory:");
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");

	db.exec(`
		CREATE TABLE businesses (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			slug TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'active'
		)
	`);
	db.exec(`
		CREATE TABLE associations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			slug TEXT NOT NULL UNIQUE,
			name TEXT NOT NULL,
			section TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'active'
		)
	`);
	db.exec(`
		CREATE TABLE business_associations (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			business_id INTEGER NOT NULL REFERENCES businesses(id) ON DELETE CASCADE,
			association_id INTEGER NOT NULL REFERENCES associations(id) ON DELETE CASCADE,
			status TEXT NOT NULL DEFAULT 'self_declared',
			source TEXT NOT NULL DEFAULT 'member_self',
			created_at INTEGER NOT NULL,
			confirmed_at INTEGER,
			confirmed_by INTEGER,
			deleted_at INTEGER
		)
	`);
	db.exec(`
		CREATE UNIQUE INDEX idx_business_associations_active
		ON business_associations(business_id, association_id)
		WHERE deleted_at IS NULL
	`);

	db.prepare("INSERT INTO businesses (id, slug, name) VALUES (1, 'acme', 'Acme BV')").run();
	db.prepare(
		"INSERT INTO associations (id, slug, name, section) VALUES (1, 'boc', 'BOC', 'lokaal-nl')",
	).run();
	return db;
}

const NOW = 1_777_000_000;
const insert = (db: Database.Database) =>
	db
		.prepare(
			"INSERT INTO business_associations (business_id, association_id, created_at) VALUES (1, 1, ?)",
		)
		.run(NOW);

describe("business_associations schema", () => {
	let db: Database.Database;
	beforeEach(() => {
		db = setupTestDb();
	});

	it("zet defaults status=self_declared en source=member_self", () => {
		insert(db);
		const row = db
			.prepare("SELECT status, source FROM business_associations WHERE id = 1")
			.get() as { status: string; source: string };
		expect(row.status).toBe("self_declared");
		expect(row.source).toBe("member_self");
	});

	it("weigert twee actieve koppelingen voor hetzelfde (bedrijf, vereniging)", () => {
		insert(db);
		expect(() => insert(db)).toThrow(/UNIQUE/i);
	});

	it("staat re-add toe nadat de eerste koppeling soft-deleted is", () => {
		insert(db);
		db.prepare("UPDATE business_associations SET deleted_at = ? WHERE id = 1").run(NOW + 10);
		// Tweede actieve koppeling mag nu, want de eerste telt niet (deleted_at gezet).
		expect(() => insert(db)).not.toThrow();
		const active = db
			.prepare("SELECT COUNT(*) c FROM business_associations WHERE deleted_at IS NULL")
			.get() as { c: number };
		expect(active.c).toBe(1);
	});

	it("cascade-delete verwijdert koppelingen als het bedrijf verdwijnt", () => {
		insert(db);
		db.prepare("DELETE FROM businesses WHERE id = 1").run();
		const rows = db.prepare("SELECT COUNT(*) c FROM business_associations").get() as { c: number };
		expect(rows.c).toBe(0);
	});

	it("cascade-delete verwijdert koppelingen als de vereniging verdwijnt", () => {
		insert(db);
		db.prepare("DELETE FROM associations WHERE id = 1").run();
		const rows = db.prepare("SELECT COUNT(*) c FROM business_associations").get() as { c: number };
		expect(rows.c).toBe(0);
	});
});
