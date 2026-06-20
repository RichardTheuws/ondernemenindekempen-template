import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const pressContacts = sqliteTable("press_contacts", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	organization: text("organization").notNull(),
	contactName: text("contact_name"),
	type: text("type", {
		enum: ["dagblad", "weekblad", "omroep", "online", "magazine", "organisatie", "gemeente"],
	}).notNull(),
	email: text("email"),
	phone: text("phone"),
	website: text("website"),
	coverageArea: text("coverage_area"),
	tier: integer("tier").notNull().default(3),
	notes: text("notes"),
	status: text("status", {
		enum: ["active", "inactive", "bounced"],
	})
		.notNull()
		.default("active"),
	lastContactedAt: integer("last_contacted_at"),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
});

export const pressReleases = sqliteTable("press_releases", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	title: text("title").notNull(),
	subtitle: text("subtitle"),
	content: text("content").notNull(),
	imageUrl: text("image_url"),
	status: text("status", {
		enum: ["draft", "sent", "archived"],
	})
		.notNull()
		.default("draft"),
	sentAt: integer("sent_at"),
	createdAt: integer("created_at").notNull(),
	updatedAt: integer("updated_at").notNull(),
});

export const pressSends = sqliteTable("press_sends", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	pressReleaseId: integer("press_release_id")
		.notNull()
		.references(() => pressReleases.id),
	pressContactId: integer("press_contact_id")
		.notNull()
		.references(() => pressContacts.id),
	sentAt: integer("sent_at"),
	status: text("status", {
		enum: ["pending", "sent", "bounced", "opened", "responded", "published"],
	})
		.notNull()
		.default("pending"),
	responseNotes: text("response_notes"),
	publishedUrl: text("published_url"),
	createdAt: integer("created_at").notNull(),
});
