import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { associations } from "./associations";
import { businesses } from "./businesses";
import { profileUsers } from "./profile-users";

/**
 * Ledengraaf — koppeling tussen een bedrijf en de ondernemersvereniging(en)
 * waarvan het lid is. OidK is GEEN ledenadministratie: dit is een publieke
 * zichtbaarheids-/marketing-badge, niet het ledenregister van de vereniging.
 *
 * Flow (PRD activatie §6.1, B1 = "meteen tonen, met label"):
 * - Een geclaimd bedrijf geeft zelf lidmaatschap op → status `self_declared`,
 *   source `member_self`. Meteen zichtbaar met "niet bevestigd"-label.
 * - Een geclaimde vereniging (of admin) bevestigt → status `confirmed`.
 * - Afwijzen → status `rejected`.
 *
 * Uniciteit: één actieve rij per (business, association) — afgedwongen via
 * partiële UNIQUE index waar deleted_at IS NULL (zie setup-all-tables.ts).
 */
export const businessAssociations = sqliteTable("business_associations", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	businessId: integer("business_id")
		.notNull()
		.references(() => businesses.id, { onDelete: "cascade" }),
	associationId: integer("association_id")
		.notNull()
		.references(() => associations.id, { onDelete: "cascade" }),
	status: text("status", { enum: ["self_declared", "confirmed", "rejected"] })
		.notNull()
		.default("self_declared"),
	source: text("source", { enum: ["member_self", "association", "admin"] })
		.notNull()
		.default("member_self"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	confirmedAt: integer("confirmed_at", { mode: "timestamp" }),
	confirmedBy: integer("confirmed_by").references(() => profileUsers.id),
	deletedAt: integer("deleted_at", { mode: "timestamp" }),
});
