import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const events = sqliteTable("events", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	title: text("title").notNull(),
	slug: text("slug").notNull().unique(),
	description: text("description").notNull(),
	location: text("location"),
	lat: real("lat"),
	lng: real("lng"),
	startDate: integer("start_date", { mode: "timestamp" }).notNull(),
	endDate: integer("end_date", { mode: "timestamp" }),
	imageUrl: text("image_url"),
	websiteUrl: text("website_url"),
	status: text("status", { enum: ["draft", "published", "cancelled"] })
		.notNull()
		.default("published"),
	createdBy: integer("created_by")
		.notNull()
		.references(() => profileUsers.id),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	costType: text("cost_type", { enum: ["free", "paid", "unknown"] }).default("unknown"),
	costDescription: text("cost_description"),
	eventType: text("event_type", {
		enum: ["netwerkborrel", "workshop", "lezing", "markt", "overig"],
	}).default("overig"),
	isExternal: integer("is_external", { mode: "boolean" }).notNull().default(false),
	externalUrl: text("external_url"),
	gemeenteSlug: text("gemeente_slug"),
});
