import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Key/value store voor runtime-configuratie (feature-flags, instelbare
 * drempels, mod-lijsten). Waarden zijn strings — callers parsen JSON/numeriek
 * zelf. Runtime-leesbaar zonder rebuild; UI-bundle kan via /api/config.
 *
 * Niet-geschikt voor secrets (die horen in env). Niet-geschikt voor
 * NEXT_PUBLIC-equivalent (build-time), zie shared.md.
 *
 * Sprint 1 seed: community.enabled=false, classifieds.enabled=false, etc.
 * Zie scripts/seed-admin-settings.ts.
 */
export const adminSettings = sqliteTable("admin_settings", {
	key: text("key").primaryKey(),
	value: text("value").notNull(),
	description: text("description"),
	updatedAt: integer("updated_at").notNull(),
});
