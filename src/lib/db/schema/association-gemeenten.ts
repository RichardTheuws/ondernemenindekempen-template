import { integer, primaryKey, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { associations } from "./associations";
import { gemeenten } from "./gemeenten-db";

/**
 * Regio-koppeling voor het wervingsblok op /regio/[gemeente]
 * (PRD activatie §6.2, F3).
 *
 * `associations.location` is vrije tekst ("Bladel", "De Kempen breed",
 * "Zuidoost-Brabant (incl. Kempen)") en mapt niet schoon naar een gemeente.
 * Deze many-to-many koppelt expliciet welke vereniging in welke gemeente
 * relevant is om te tonen.
 *
 * `is_primary` onderscheidt een lokale thuisbasis (lokaal-nl/lokaal-be,
 * één gemeente) van bredere dekking (koepel/regionaal, vele gemeenten) zodat
 * het wervingsblok "Lokaal in X" kan scheiden van "Regionaal/landelijk actief".
 *
 * Gevuld via eenmalige curatie-mapping (~90 rijen) — PO keurt (B4).
 */
export const associationGemeenten = sqliteTable(
	"association_gemeenten",
	{
		associationId: integer("association_id")
			.notNull()
			.references(() => associations.id, { onDelete: "cascade" }),
		gemeenteSlug: text("gemeente_slug")
			.notNull()
			.references(() => gemeenten.slug, { onDelete: "cascade" }),
		isPrimary: integer("is_primary", { mode: "boolean" }).notNull().default(false),
	},
	(t) => ({
		pk: primaryKey({ columns: [t.associationId, t.gemeenteSlug] }),
	}),
);
