/**
 * Seed de 12 v1 forum-categorieën in 5 pillars (community, vakgebied,
 * crossborder, regio, help). Idempotent via INSERT OR IGNORE op `slug` +
 * UPDATE van name/description/pillar/etc. voor bestaande rijen.
 *
 * Bron: PRD brief-05 §9.2 (uitgebreid naar 12 categorieën zoals task Sprint 1
 * voorschrijft). country_scope bepaalt wie mag **posten** (niet lezen).
 *
 * Gebruik:
 *   bun scripts/seed-forum-categories.ts
 *   ./deploy.sh --run-script scripts/seed-forum-categories.ts   # op prod
 *
 * Top-level `await` werkt niet in tsx+cjs — alles in async main() (zie
 * shared.md gotcha).
 */
import Database from "better-sqlite3";

interface SeedCategory {
	slug: string;
	name: string;
	description: string;
	pillar: "community" | "vakgebied" | "crossborder" | "regio" | "help";
	sortOrder: number;
	countryScope: "all" | "nl" | "be";
	isBtwHelpdesk?: boolean;
	isAnonymousAllowed?: boolean;
	minTrustLevel?: 0 | 1 | 2 | 3;
}

// 12 categorieën in 5 pillars. Volgorde = UI-sortering binnen elke pillar.
const CATEGORIES: SeedCategory[] = [
	// Pillar: community (2)
	{
		slug: "algemeen",
		name: "Algemeen",
		description:
			"Open inloop voor alles wat niet elders past — aankondigingen, kleine vragen, polls.",
		pillar: "community",
		sortOrder: 1,
		countryScope: "all",
	},
	{
		slug: "even-voorstellen",
		name: "Even voorstellen",
		description: "Nieuw in de Kempen-community? Maak jezelf bekend aan je collega-ondernemers.",
		pillar: "community",
		sortOrder: 2,
		countryScope: "all",
	},

	// Pillar: vakgebied (5) — gekozen o.b.v. grootste branches in OIDK
	// (bouw + agro + horeca + zorg + dienstverlening). Overige branches
	// (industrie, detailhandel) komen in v1.1 als de community groeit.
	{
		slug: "bouw",
		name: "Bouw",
		description: "Bouwnijverheid, installatietechniek, renovatie, aannemers, bouwmaterialen.",
		pillar: "vakgebied",
		sortOrder: 1,
		countryScope: "all",
	},
	{
		slug: "agro",
		name: "Agro",
		description: "Landbouw, veeteelt, tuinbouw, agrarische dienstverlening, voedselproductie.",
		pillar: "vakgebied",
		sortOrder: 2,
		countryScope: "all",
	},
	{
		slug: "horeca",
		name: "Horeca",
		description: "Restaurants, cafés, catering, hotels, leisure en events.",
		pillar: "vakgebied",
		sortOrder: 3,
		countryScope: "all",
	},
	{
		slug: "zorg",
		name: "Zorg",
		description: "Zorgaanbieders, kinderopvang, welzijn, gezondheid, therapeutische praktijken.",
		pillar: "vakgebied",
		sortOrder: 4,
		countryScope: "all",
	},
	{
		slug: "dienstverlening",
		name: "Zakelijke dienstverlening",
		description: "Advies, IT, marketing, finance, HR, juridisch, detailhandel, industrie.",
		pillar: "vakgebied",
		sortOrder: 5,
		countryScope: "all",
	},

	// Pillar: crossborder (2)
	{
		slug: "btw-helpdesk",
		name: "BTW/TVA helpdesk",
		description:
			"Alles over BTW, TVA en cross-border fiscaliteit NL↔BE. Door fiscalisten beantwoord.",
		pillar: "crossborder",
		sortOrder: 1,
		countryScope: "all",
		isBtwHelpdesk: true,
	},
	{
		slug: "nl-be-uitwisseling",
		name: "NL ↔ BE uitwisseling",
		description: "Samenwerking, netwerken en ervaringen tussen Nederlandse en Belgische Kempen.",
		pillar: "crossborder",
		sortOrder: 2,
		countryScope: "all",
	},

	// Pillar: regio (2)
	{
		slug: "kempen-nl",
		name: "Nederlandse Kempen",
		description: "Regionale discussies voor de Nederlandse Kempen (Bergeijk, Eersel, Bladel …).",
		pillar: "regio",
		sortOrder: 1,
		countryScope: "nl",
	},
	{
		slug: "kempen-be",
		name: "Belgische Kempen",
		description: "Regionale discussies voor de Belgische Kempen (Mol, Turnhout, Geel, Lommel …).",
		pillar: "regio",
		sortOrder: 2,
		countryScope: "be",
	},

	// Pillar: help (1)
	{
		slug: "anoniem-vragen",
		name: "Anoniem vragen",
		description:
			"Stel vragen zonder dat je naam erbij komt. Alleen beschikbaar in v1.1 — schema staat al klaar.",
		pillar: "help",
		sortOrder: 1,
		countryScope: "all",
		isAnonymousAllowed: true,
	},
];

async function main() {
	if (CATEGORIES.length !== 12) {
		throw new Error(`Expected 12 seed categories, got ${CATEGORIES.length} — fix the seed array.`);
	}

	const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
	const db = new Database(databaseUrl);
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");

	const now = Math.floor(Date.now() / 1000);
	const insertStmt = db.prepare(`
		INSERT OR IGNORE INTO forum_categories (
			slug, name, description, pillar, sort_order,
			is_btw_helpdesk, is_anonymous_allowed, country_scope, min_trust_level,
			thread_count, created_at
		)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
	`);
	const updateStmt = db.prepare(`
		UPDATE forum_categories
		   SET name = ?, description = ?, pillar = ?, sort_order = ?,
		       is_btw_helpdesk = ?, is_anonymous_allowed = ?, country_scope = ?,
		       min_trust_level = ?
		 WHERE slug = ?
	`);

	let inserted = 0;
	let updated = 0;
	const tx = db.transaction((items: SeedCategory[]) => {
		for (const c of items) {
			const result = insertStmt.run(
				c.slug,
				c.name,
				c.description,
				c.pillar,
				c.sortOrder,
				c.isBtwHelpdesk ? 1 : 0,
				c.isAnonymousAllowed ? 1 : 0,
				c.countryScope,
				c.minTrustLevel ?? 0,
				now,
			);
			if (result.changes > 0) {
				inserted += 1;
			} else {
				updateStmt.run(
					c.name,
					c.description,
					c.pillar,
					c.sortOrder,
					c.isBtwHelpdesk ? 1 : 0,
					c.isAnonymousAllowed ? 1 : 0,
					c.countryScope,
					c.minTrustLevel ?? 0,
					c.slug,
				);
				updated += 1;
			}
		}
	});
	tx(CATEGORIES);

	const total = (db.prepare("SELECT COUNT(*) AS n FROM forum_categories").get() as { n: number }).n;
	console.log(
		`[seed-forum-categories] inserted=${inserted}, updated=${updated}, total in DB=${total}`,
	);
	if (total !== 12) {
		console.warn(
			`[seed-forum-categories] WARNING: expected 12 total categories, DB has ${total}. Old rows may linger.`,
		);
	}
	db.close();
}

/** Re-export so tests can drive the seed deterministically without spawning a subprocess. */
export function seedForumCategories(db: Database.Database): {
	inserted: number;
	updated: number;
	total: number;
} {
	const now = Math.floor(Date.now() / 1000);
	const insertStmt = db.prepare(`
		INSERT OR IGNORE INTO forum_categories (
			slug, name, description, pillar, sort_order,
			is_btw_helpdesk, is_anonymous_allowed, country_scope, min_trust_level,
			thread_count, created_at
		)
		VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
	`);
	const updateStmt = db.prepare(`
		UPDATE forum_categories
		   SET name = ?, description = ?, pillar = ?, sort_order = ?,
		       is_btw_helpdesk = ?, is_anonymous_allowed = ?, country_scope = ?,
		       min_trust_level = ?
		 WHERE slug = ?
	`);
	let inserted = 0;
	let updated = 0;
	const tx = db.transaction((items: SeedCategory[]) => {
		for (const c of items) {
			const result = insertStmt.run(
				c.slug,
				c.name,
				c.description,
				c.pillar,
				c.sortOrder,
				c.isBtwHelpdesk ? 1 : 0,
				c.isAnonymousAllowed ? 1 : 0,
				c.countryScope,
				c.minTrustLevel ?? 0,
				now,
			);
			if (result.changes > 0) {
				inserted += 1;
			} else {
				updateStmt.run(
					c.name,
					c.description,
					c.pillar,
					c.sortOrder,
					c.isBtwHelpdesk ? 1 : 0,
					c.isAnonymousAllowed ? 1 : 0,
					c.countryScope,
					c.minTrustLevel ?? 0,
					c.slug,
				);
				updated += 1;
			}
		}
	});
	tx(CATEGORIES);
	const total = (db.prepare("SELECT COUNT(*) AS n FROM forum_categories").get() as { n: number }).n;
	return { inserted, updated, total };
}

export { CATEGORIES as FORUM_CATEGORIES_SEED };

// Run as CLI when executed directly (not when imported by tests).
if (require.main === module) {
	main().catch((e) => {
		console.error(e);
		process.exit(1);
	});
}
