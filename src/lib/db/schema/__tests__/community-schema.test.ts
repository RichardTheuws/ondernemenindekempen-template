/**
 * Schema + seed tests voor Sprint 1 community tables. Gebruikt een
 * in-memory SQLite DB (`:memory:`) en de minimale CREATE TABLE DDL die
 * nodig is om FK/CHECK/UNIQUE + trigger-gedrag te valideren.
 *
 * We duplicéren de DDL hier bewust (in plaats van het setup-all-tables script
 * te importeren): die file heeft top-level side-effects (console.log,
 * bootstrap van 50+ tables) die in unit-context niet gewenst zijn. Het
 * cost-benefit van die duplicatie is laag — CHECK-constraints die hier falen
 * falen ook in productie, wat de waarde is.
 */
import Database from "better-sqlite3";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { seedAdminSettings } from "../../../../../scripts/seed-admin-settings";
import { seedForumCategories } from "../../../../../scripts/seed-forum-categories";

function setupTestDb(): Database.Database {
	const db = new Database(":memory:");
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");

	// Minimale parent-tabel voor FK-checks (we hoeven niet de hele profile_users
	// kolomset; CHECK-constraints zijn niet relevant voor parent-relaties hier).
	db.exec(`
		CREATE TABLE profile_users (
			id INTEGER PRIMARY KEY AUTOINCREMENT,
			name TEXT NOT NULL,
			phone TEXT NOT NULL UNIQUE,
			password_hash TEXT NOT NULL,
			status TEXT NOT NULL DEFAULT 'active',
			created_at INTEGER NOT NULL,
			updated_at INTEGER NOT NULL,
			country_code TEXT NOT NULL DEFAULT 'nl' CHECK (country_code IN ('nl','be')),
			trust_level INTEGER NOT NULL DEFAULT 0 CHECK (trust_level BETWEEN 0 AND 3),
			is_moderator INTEGER NOT NULL DEFAULT 0 CHECK (is_moderator IN (0,1))
		)
	`);

	db.exec(`
		CREATE TABLE forum_categories (
			id                    INTEGER PRIMARY KEY AUTOINCREMENT,
			slug                  TEXT NOT NULL UNIQUE,
			name                  TEXT NOT NULL,
			description           TEXT,
			parent_id             INTEGER REFERENCES forum_categories(id) ON DELETE RESTRICT,
			pillar                TEXT NOT NULL CHECK (pillar IN ('community','vakgebied','crossborder','regio','help')),
			moderator_group_id    INTEGER REFERENCES profile_users(id) ON DELETE SET NULL,
			sort_order            INTEGER NOT NULL DEFAULT 0,
			is_btw_helpdesk       INTEGER NOT NULL DEFAULT 0 CHECK (is_btw_helpdesk IN (0,1)),
			is_anonymous_allowed  INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous_allowed IN (0,1)),
			country_scope         TEXT NOT NULL DEFAULT 'all' CHECK (country_scope IN ('all','nl','be')),
			min_trust_level       INTEGER NOT NULL DEFAULT 0 CHECK (min_trust_level BETWEEN 0 AND 3),
			thread_count          INTEGER NOT NULL DEFAULT 0,
			last_activity_at      INTEGER,
			created_at            INTEGER NOT NULL
		)
	`);

	db.exec(`
		CREATE TABLE forum_threads (
			id                INTEGER PRIMARY KEY AUTOINCREMENT,
			category_id       INTEGER NOT NULL REFERENCES forum_categories(id) ON DELETE RESTRICT,
			author_id         INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
			slug              TEXT NOT NULL,
			title             TEXT NOT NULL CHECK (length(title) BETWEEN 6 AND 160),
			body              TEXT NOT NULL CHECK (length(body) BETWEEN 20 AND 20000),
			body_html         TEXT NOT NULL,
			status            TEXT NOT NULL DEFAULT 'published'
			                  CHECK (status IN ('draft','published','under_review','hidden','archived','locked')),
			is_anonymous      INTEGER NOT NULL DEFAULT 0 CHECK (is_anonymous IN (0,1)),
			is_pinned         INTEGER NOT NULL DEFAULT 0 CHECK (is_pinned IN (0,1)),
			is_locked         INTEGER NOT NULL DEFAULT 0 CHECK (is_locked IN (0,1)),
			country           TEXT CHECK (country IS NULL OR country IN ('nl','be')),
			view_count        INTEGER NOT NULL DEFAULT 0,
			comment_count     INTEGER NOT NULL DEFAULT 0,
			reaction_count    INTEGER NOT NULL DEFAULT 0,
			report_count      INTEGER NOT NULL DEFAULT 0,
			last_activity_at  INTEGER NOT NULL,
			created_at        INTEGER NOT NULL,
			updated_at        INTEGER NOT NULL,
			deleted_at        INTEGER,
			UNIQUE (category_id, slug)
		)
	`);

	db.exec(`
		CREATE TABLE forum_thread_reactions (
			id         INTEGER PRIMARY KEY AUTOINCREMENT,
			thread_id  INTEGER NOT NULL REFERENCES forum_threads(id) ON DELETE CASCADE,
			user_id    INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE CASCADE,
			emoji      TEXT NOT NULL CHECK (emoji IN ('interesse','samenwerken','vraag','tip','lokaal','bedankt')),
			created_at INTEGER NOT NULL,
			UNIQUE (thread_id, user_id, emoji)
		)
	`);

	// classifieds — minimal chain, no categories/gemeenten FKs to keep setup light.
	db.exec(`
		CREATE TABLE classifieds_listings (
			id                  INTEGER PRIMARY KEY AUTOINCREMENT,
			slug                TEXT NOT NULL UNIQUE,
			author_id           INTEGER NOT NULL REFERENCES profile_users(id) ON DELETE RESTRICT,
			type                TEXT NOT NULL CHECK (type IN ('aanbod','vraag','samenwerking','overstock','overflow_werk')),
			category_id         INTEGER,
			title               TEXT NOT NULL CHECK (length(title) BETWEEN 6 AND 120),
			description         TEXT NOT NULL,
			description_html    TEXT NOT NULL,
			price_cents         INTEGER,
			price_vat_included  INTEGER NOT NULL DEFAULT 0 CHECK (price_vat_included IN (0,1)),
			currency            TEXT NOT NULL DEFAULT 'EUR' CHECK (currency='EUR'),
			valid_until         INTEGER NOT NULL,
			gemeente_slug       TEXT,
			country             TEXT NOT NULL CHECK (country IN ('nl','be')),
			status              TEXT NOT NULL DEFAULT 'published'
			                    CHECK (status IN ('draft','published','under_review','hidden','expired','closed')),
			contact_preferences TEXT NOT NULL DEFAULT '{"messaging":true,"telegram":false,"email":false,"phone":false}',
			view_count          INTEGER NOT NULL DEFAULT 0,
			contact_count       INTEGER NOT NULL DEFAULT 0,
			report_count        INTEGER NOT NULL DEFAULT 0,
			created_at          INTEGER NOT NULL,
			updated_at          INTEGER NOT NULL,
			closed_at           INTEGER,
			deleted_at          INTEGER
		)
	`);

	db.exec(`
		CREATE VIRTUAL TABLE classifieds_listings_fts USING fts5(
			title, description, gemeente, category_name, author_name,
			content='', contentless_delete=1
		)
	`);

	db.exec(`
		CREATE TRIGGER classifieds_listings_ai
		AFTER INSERT ON classifieds_listings
		WHEN NEW.status = 'published' AND NEW.deleted_at IS NULL
		BEGIN
			INSERT INTO classifieds_listings_fts(rowid, title, description, gemeente, category_name, author_name)
			VALUES (NEW.id, NEW.title, NEW.description, COALESCE(NEW.gemeente_slug, ''), '', '');
		END
	`);
	db.exec(`
		CREATE TRIGGER classifieds_listings_au
		AFTER UPDATE ON classifieds_listings
		BEGIN
			DELETE FROM classifieds_listings_fts WHERE rowid = OLD.id;
			INSERT INTO classifieds_listings_fts(rowid, title, description, gemeente, category_name, author_name)
			SELECT NEW.id, NEW.title, NEW.description, COALESCE(NEW.gemeente_slug, ''), '', ''
			WHERE NEW.status = 'published' AND NEW.deleted_at IS NULL;
		END
	`);
	db.exec(`
		CREATE TRIGGER classifieds_listings_ad
		AFTER DELETE ON classifieds_listings
		BEGIN
			DELETE FROM classifieds_listings_fts WHERE rowid = OLD.id;
		END
	`);

	// admin_settings (voor seed-admin-settings test)
	db.exec(`
		CREATE TABLE admin_settings (
			key         TEXT PRIMARY KEY,
			value       TEXT NOT NULL,
			description TEXT,
			updated_at  INTEGER NOT NULL
		)
	`);

	return db;
}

function insertUser(db: Database.Database, id: number, name: string): void {
	db.prepare(
		"INSERT INTO profile_users (id, name, phone, password_hash, status, created_at, updated_at) VALUES (?, ?, ?, 'x', 'active', 0, 0)",
	).run(id, name, `+3160000000${id}`);
}

function insertCategory(db: Database.Database, id: number, slug: string, pillar: string): void {
	db.prepare(
		"INSERT INTO forum_categories (id, slug, name, pillar, created_at) VALUES (?, ?, ?, ?, ?)",
	).run(id, slug, slug, pillar, 0);
}

describe("community schema — Sprint 1", () => {
	let db: Database.Database;

	beforeEach(() => {
		db = setupTestDb();
	});

	afterEach(() => {
		db.close();
	});

	describe("foreign key constraints", () => {
		it("forum_threads → forum_categories ON DELETE RESTRICT blocks category delete", () => {
			insertUser(db, 1, "Richard");
			insertCategory(db, 10, "algemeen", "community");
			db.prepare(
				`INSERT INTO forum_threads (category_id, author_id, slug, title, body, body_html, last_activity_at, created_at, updated_at)
				 VALUES (10, 1, 'welkom', 'Welkom in de community!', 'Hallo allemaal, veel plezier op dit forum.', '<p>Hallo</p>', 0, 0, 0)`,
			).run();

			// RESTRICT: deleten van category met threads moet falen.
			expect(() => db.prepare("DELETE FROM forum_categories WHERE id = 10").run()).toThrow(
				/FOREIGN KEY/i,
			);
		});
	});

	describe("UNIQUE constraints", () => {
		it("forum_thread_reactions prevents duplicate (thread,user,emoji)", () => {
			insertUser(db, 1, "Richard");
			insertCategory(db, 10, "algemeen", "community");
			db.prepare(
				`INSERT INTO forum_threads (id, category_id, author_id, slug, title, body, body_html, last_activity_at, created_at, updated_at)
				 VALUES (100, 10, 1, 'welkom', 'Welkom in de community!', 'Hallo allemaal, veel plezier op dit forum.', '<p>Hallo</p>', 0, 0, 0)`,
			).run();

			const insert = db.prepare(
				"INSERT INTO forum_thread_reactions (thread_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)",
			);

			// 1e reaction OK.
			expect(() => insert.run(100, 1, "interesse", 0)).not.toThrow();
			// 2e met zelfde emoji door zelfde user → UNIQUE-fail.
			expect(() => insert.run(100, 1, "interesse", 0)).toThrow(/UNIQUE/i);
			// Andere emoji door zelfde user → OK.
			expect(() => insert.run(100, 1, "tip", 0)).not.toThrow();
		});
	});

	describe("CHECK constraints", () => {
		it("forum_threads rejects invalid status value", () => {
			insertUser(db, 1, "Richard");
			insertCategory(db, 10, "algemeen", "community");
			expect(() =>
				db
					.prepare(
						`INSERT INTO forum_threads (category_id, author_id, slug, title, body, body_html, status, last_activity_at, created_at, updated_at)
						 VALUES (10, 1, 'test', 'Geldige titel hier', 'Geldige body-tekst met genoeg letters.', '<p>Hi</p>', 'rubbish', 0, 0, 0)`,
					)
					.run(),
			).toThrow(/CHECK/i);
		});

		it("forum_thread_reactions rejects emoji outside whitelist", () => {
			insertUser(db, 1, "Richard");
			insertCategory(db, 10, "algemeen", "community");
			db.prepare(
				`INSERT INTO forum_threads (id, category_id, author_id, slug, title, body, body_html, last_activity_at, created_at, updated_at)
				 VALUES (200, 10, 1, 'x', 'Geldige titel hier', 'Geldige body-tekst met genoeg letters.', '<p>Hi</p>', 0, 0, 0)`,
			).run();
			expect(() =>
				db
					.prepare(
						"INSERT INTO forum_thread_reactions (thread_id, user_id, emoji, created_at) VALUES (?, ?, ?, ?)",
					)
					.run(200, 1, "heart", 0),
			).toThrow(/CHECK/i);
		});
	});

	describe("seedForumCategories()", () => {
		it("produces exactly 12 categories on first run and is idempotent", () => {
			const first = seedForumCategories(db);
			expect(first.total).toBe(12);
			expect(first.inserted).toBe(12);
			expect(first.updated).toBe(0);

			const second = seedForumCategories(db);
			expect(second.total).toBe(12);
			expect(second.inserted).toBe(0);
			expect(second.updated).toBe(12);

			// Verifieer pillars zitten in de verwachte set.
			const pillars = db
				.prepare("SELECT DISTINCT pillar FROM forum_categories ORDER BY pillar")
				.all() as Array<{ pillar: string }>;
			expect(pillars.map((p) => p.pillar)).toEqual([
				"community",
				"crossborder",
				"help",
				"regio",
				"vakgebied",
			]);
		});
	});

	describe("seedAdminSettings()", () => {
		it("produces 7 settings with community.enabled=false", () => {
			const result = seedAdminSettings(db);
			// 6 Sprint-1 settings + classifieds.grace_period_days added in Sprint 3.
			expect(result.total).toBe(7);
			expect(result.inserted).toBe(7);

			const enabled = db
				.prepare("SELECT value FROM admin_settings WHERE key = 'community.enabled'")
				.get() as { value: string } | undefined;
			expect(enabled?.value).toBe("false");

			// Een tweede run wijzigt bestaande waarden niet.
			db.prepare("UPDATE admin_settings SET value='true' WHERE key='community.enabled'").run();
			const second = seedAdminSettings(db);
			expect(second.inserted).toBe(0);
			expect(second.keptExisting).toBe(7);
			const after = db
				.prepare("SELECT value FROM admin_settings WHERE key = 'community.enabled'")
				.get() as { value: string };
			// Waarde blijft 'true' omdat INSERT OR IGNORE niet overschrijft.
			expect(after.value).toBe("true");
		});
	});

	describe("FTS5 trigger sync", () => {
		it("classifieds_listings_fts is updated on INSERT / UPDATE / DELETE", () => {
			insertUser(db, 1, "Richard");

			const now = Math.floor(Date.now() / 1000);
			const validUntil = now + 30 * 86400;

			// INSERT → row moet in FTS belanden
			db.prepare(
				`INSERT INTO classifieds_listings (id, slug, author_id, type, title, description, description_html, valid_until, country, status, created_at, updated_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
			).run(
				1,
				"smeermiddelen-tilburg",
				1,
				"aanbod",
				"Smeermiddelen aanbieding Tilburg",
				"Verschillende merken smeermiddelen voor de metaalindustrie.",
				"<p>Smeermiddelen</p>",
				validUntil,
				"nl",
				"published",
				now,
				now,
			);

			// Contentless FTS5 kan kolommen niet terug-selecteren, maar wel MATCHen.
			const hit = db
				.prepare(
					"SELECT rowid FROM classifieds_listings_fts WHERE classifieds_listings_fts MATCH 'smeermiddelen'",
				)
				.all() as Array<{ rowid: number }>;
			expect(hit.map((r) => r.rowid)).toContain(1);

			// UPDATE van title naar iets zonder 'smeermiddelen' → oude match verdwijnt,
			// nieuwe match verschijnt.
			db.prepare(
				"UPDATE classifieds_listings SET title = 'Nieuwe titel reinigingsartikelen' WHERE id = 1",
			).run();
			const afterUpdate = db
				.prepare(
					"SELECT rowid FROM classifieds_listings_fts WHERE classifieds_listings_fts MATCH 'reinigingsartikelen'",
				)
				.all() as Array<{ rowid: number }>;
			expect(afterUpdate.map((r) => r.rowid)).toContain(1);

			// UPDATE naar status=hidden → FTS moet rij verwijderen (alleen published indexeerbaar)
			db.prepare("UPDATE classifieds_listings SET status = 'hidden' WHERE id = 1").run();
			const afterHide = db
				.prepare(
					"SELECT rowid FROM classifieds_listings_fts WHERE classifieds_listings_fts MATCH 'reinigingsartikelen'",
				)
				.all();
			expect(afterHide.length).toBe(0);

			// DELETE-trigger werkt ook (al is rij al weg uit FTS) — niet crashen.
			expect(() => db.prepare("DELETE FROM classifieds_listings WHERE id = 1").run()).not.toThrow();
		});
	});
});
