import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const businesses = sqliteTable("businesses", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	name: text("name").notNull(),
	kvk: text("kvk"),
	btw: text("btw"),
	contactPerson: text("contact_person"),
	email: text("email"),
	phone: text("phone"),
	website: text("website"),
	street: text("street"),
	city: text("city"),
	postalCode: text("postal_code"),
	province: text("province"),
	lat: real("lat"),
	lng: real("lng"),
	shortDescription: text("short_description"),
	longDescription: text("long_description"),
	logoUrl: text("logo_url"),
	imageUrls: text("image_urls", { mode: "json" }).$type<string[]>().default([]),
	status: text("status", { enum: ["pending", "active", "archived"] })
		.notNull()
		.default("pending"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	approvedAt: integer("approved_at", { mode: "timestamp" }),
	claimedBy: integer("claimed_by").references(() => profileUsers.id),
	selfRegistered: integer("self_registered", { mode: "boolean" }).notNull().default(false),
	// AVG art. 7 lid 1 — aantoonbare toestemming bij aanmelden (nullable voor bestaande rijen)
	consentedAt: integer("consented_at", { mode: "timestamp" }),
	// Community v1 — PRD brief-05 §1.16 / task Sprint 1 §2.
	// BE-ondernemingsnummer (KBO), nullable — naast bestaande `kvk` voor NL.
	kboNumber: text("kbo_number"),
});
