import type {
	ContactPreferences,
	ListingCountry,
	ListingStatus,
	ListingType,
} from "@/lib/classifieds/types";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { categories } from "./categories";
import { gemeenten } from "./gemeenten-db";
import { profileUsers } from "./profile-users";

/**
 * Vraag & aanbod listings. 5 types: aanbod|vraag|samenwerking|overstock|overflow_werk.
 * (DB stores `overflow_werk` for historical reasons; types.ts exposes `overflow` —
 * handlers normalise at the boundary.)
 *
 * `valid_until` is REQUIRED — no eternal listings. Default 30d bij create,
 * max 180d totaal (incl. renewals). Expiry-cron zet status='expired' hourly.
 *
 * PRD brief-05 §1.7.
 */
export const classifiedsListings = sqliteTable("classifieds_listings", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	authorId: integer("author_id")
		.notNull()
		.references(() => profileUsers.id, { onDelete: "restrict" }),
	type: text("type").notNull().$type<ListingType | "overflow_werk">(),
	categoryId: integer("category_id").references(() => categories.id, { onDelete: "set null" }),
	title: text("title").notNull(),
	description: text("description").notNull(),
	descriptionHtml: text("description_html").notNull(),
	priceCents: integer("price_cents"),
	priceVatIncluded: integer("price_vat_included", { mode: "boolean" }).notNull().default(false),
	currency: text("currency").notNull().default("EUR"),
	validUntil: integer("valid_until").notNull(),
	gemeenteSlug: text("gemeente_slug").references(() => gemeenten.slug, { onDelete: "set null" }),
	country: text("country").notNull().$type<ListingCountry>(),
	status: text("status").notNull().default("published").$type<ListingStatus>(),
	contactPreferences: text("contact_preferences", { mode: "json" })
		.$type<ContactPreferences>()
		.notNull()
		.default({ messaging: true, telegram: false, email: false, phone: false }),
	viewCount: integer("view_count").notNull().default(0),
	contactCount: integer("contact_count").notNull().default(0),
	reportCount: integer("report_count").notNull().default(0),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
	closedAt: integer("closed_at"),
	deletedAt: integer("deleted_at"),
	/**
	 * Sprint 3 — expiry cron uses this as a one-shot idempotency flag so the
	 * "verloopt binnenkort" warning email goes out exactly once per validity
	 * cycle. Reset to 0 on renew.
	 */
	expiryNotificationSent: integer("expiry_notification_sent", { mode: "boolean" })
		.notNull()
		.default(false),
});
