import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const profileUsers = sqliteTable("profile_users", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	name: text("name").notNull(),
	email: text("email"),
	phone: text("phone").notNull().unique(),
	passwordHash: text("password_hash").notNull(),
	status: text("status", { enum: ["active", "suspended", "deleted"] })
		.notNull()
		.default("active"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	// AVG art. 7 lid 1 — aantoonbare toestemming bij registratie (nullable voor bestaande rijen)
	consentedAt: integer("consented_at", { mode: "timestamp" }),
	// Community v1 — PRD brief-05 §1.16 / task Sprint 1 §2.
	// Per task spec: country_code 'nl'|'be' with DEFAULT 'nl' NOT NULL.
	countryCode: text("country_code", { enum: ["nl", "be"] })
		.notNull()
		.default("nl"),
	// Trust level 0-3, intern. Nooit publiek.
	trustLevel: integer("trust_level").notNull().default(0),
	// Moderator-flag — v1: Richard-only (zie main PRD §10 Q1).
	isModerator: integer("is_moderator", { mode: "boolean" }).notNull().default(false),
});
