import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { classifiedsListings } from "./classifieds-listings";

/**
 * Images voor V&A-listings. Max 4 per listing (enforced in API, niet DB —
 * consistent met businesses.imageUrls pattern). Upload via bestaande
 * image-processing.ts pipeline → WebP in oidk-uploads volume.
 *
 * Path convention: classifieds/<listing_id>/<uuid>.webp
 * PRD brief-05 §1.8.
 */
export const classifiedsImages = sqliteTable("classifieds_images", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	listingId: integer("listing_id")
		.notNull()
		.references(() => classifiedsListings.id, { onDelete: "cascade" }),
	path: text("path").notNull(),
	sortOrder: integer("sort_order").notNull().default(0),
	createdAt: integer("created_at").notNull(),
});
