import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { feedSources } from "./feed-sources";

export const feedItems = sqliteTable("feed_items", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	feedSourceId: integer("feed_source_id")
		.notNull()
		.references(() => feedSources.id, { onDelete: "cascade" }),
	externalId: text("external_id").notNull(),
	externalUrl: text("external_url"),
	title: text("title").notNull(),
	description: text("description"),
	content: text("content"),
	imageUrl: text("image_url"),
	publishedAt: integer("published_at", { mode: "timestamp" }),
	eventStartDate: integer("event_start_date", { mode: "timestamp" }),
	eventEndDate: integer("event_end_date", { mode: "timestamp" }),
	eventLocation: text("event_location"),
	status: text("status", { enum: ["pending", "approved", "rejected"] })
		.notNull()
		.default("pending"),
	approvedBy: integer("approved_by"),
	decidedAt: integer("decided_at", { mode: "timestamp" }),
	targetType: text("target_type", { enum: ["event", "news"] }),
	targetId: integer("target_id"),
	rawData: text("raw_data"),
	// Lossy normalised title (lowercase, no punctuation/whitespace, 60 chars)
	// used for cross-source duplicate detection — see lib/feeds/dedupe.ts.
	titleSignature: text("title_signature").notNull().default(""),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
