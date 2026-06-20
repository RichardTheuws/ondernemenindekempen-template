/**
 * Seed `admin_settings` met Sprint 1 defaults. Runtime feature-flags +
 * V&A-instellingen. Niet via NEXT_PUBLIC_ (build-time, zie shared.md); deze
 * tabel is runtime-leesbaar en kan per container-restart worden gewijzigd.
 *
 * Idempotent: INSERT OR IGNORE op key. Bestaande waarden (bijv. als admin ze
 * handmatig aanpaste) worden NIET overschreven.
 *
 * Gebruik:
 *   bun scripts/seed-admin-settings.ts
 *   ./deploy.sh --run-script scripts/seed-admin-settings.ts    # op prod
 */
import Database from "better-sqlite3";

interface Setting {
	key: string;
	value: string;
	description: string;
}

// Sprint 1 seed-set. 6 settings total.
const SETTINGS: Setting[] = [
	{
		key: "community.enabled",
		value: "false",
		description:
			"Runtime feature-flag voor /community routes. 'false' = 404. Schakel aan na launch.",
	},
	{
		key: "community.moderator_ids",
		// v1 = Richard-only (main PRD §10 Q1). Profile user ID 1 — bevestigd via
		// query hieronder; fallback op '[1]' als er nog geen profile_users zijn.
		value: "[1]",
		description: "JSON-array van profile_user.id's met moderator-privileges.",
	},
	{
		key: "classifieds.enabled",
		value: "false",
		description:
			"Runtime feature-flag voor /vraag-en-aanbod routes. 'false' = 404. Schakel aan na launch.",
	},
	{
		key: "classifieds.max_images_per_listing",
		value: "4",
		description: "Max aantal images per V&A-listing (PRD brief-05 §1.8).",
	},
	{
		key: "classifieds.default_validity_days",
		value: "30",
		description: "Default valid_until bij nieuwe listing in dagen (PRD §1.7).",
	},
	{
		key: "classifieds.max_renewal_days",
		value: "180",
		description: "Max totale looptijd inclusief renewals in dagen (PRD §4.3).",
	},
	{
		key: "classifieds.grace_period_days",
		value: "7",
		description:
			"Aantal dagen nadat valid_until is verstreken voordat de expiry-cron de listing op 'expired' zet (Sprint 3).",
	},
];

async function main() {
	const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
	const db = new Database(databaseUrl);
	db.pragma("journal_mode = WAL");
	db.pragma("foreign_keys = ON");

	// Probeer de moderator_ids-value dynamisch te vullen met bestaande admin-ids.
	// Als er profile_users zijn met is_moderator=1, gebruik die. Anders val
	// terug op ID 1 (aanname = Richard). Bij lege tabel: blijft '[1]'.
	try {
		const mods = db
			.prepare("SELECT id FROM profile_users WHERE is_moderator = 1 ORDER BY id ASC")
			.all() as Array<{ id: number }>;
		if (mods.length > 0) {
			const ids = mods.map((m) => m.id);
			const setting = SETTINGS.find((s) => s.key === "community.moderator_ids");
			if (setting) {
				setting.value = JSON.stringify(ids);
			}
		}
	} catch {
		// is_moderator-kolom bestaat nog niet op dit moment — gebruik default '[1]'.
	}

	const result = seedAdminSettings(db);
	console.log(
		`[seed-admin-settings] inserted=${result.inserted}, kept_existing=${result.keptExisting}, total=${result.total}`,
	);
	db.close();
}

/** Seed-functie die tests kunnen aanroepen op een in-memory DB. */
export function seedAdminSettings(db: Database.Database): {
	inserted: number;
	keptExisting: number;
	total: number;
} {
	const now = Math.floor(Date.now() / 1000);
	const stmt = db.prepare(`
		INSERT OR IGNORE INTO admin_settings (key, value, description, updated_at)
		VALUES (?, ?, ?, ?)
	`);
	let inserted = 0;
	let keptExisting = 0;
	const tx = db.transaction((items: Setting[]) => {
		for (const s of items) {
			const res = stmt.run(s.key, s.value, s.description, now);
			if (res.changes > 0) inserted += 1;
			else keptExisting += 1;
		}
	});
	tx(SETTINGS);
	const total = (db.prepare("SELECT COUNT(*) AS n FROM admin_settings").get() as { n: number }).n;
	return { inserted, keptExisting, total };
}

export { SETTINGS as ADMIN_SETTINGS_SEED };

if (require.main === module) {
	main().catch((e) => {
		console.error(e);
		process.exit(1);
	});
}
