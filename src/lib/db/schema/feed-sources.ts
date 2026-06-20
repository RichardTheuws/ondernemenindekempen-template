import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const feedSources = sqliteTable("feed_sources", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	name: text("name").notNull(),
	url: text("url").notNull(),
	feedType: text("feed_type", { enum: ["rss", "atom", "ical", "scraper"] }).notNull(),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}),
	entityId: integer("entity_id"),
	status: text("status", { enum: ["active", "paused", "error"] })
		.notNull()
		.default("active"),
	lastFetchedAt: integer("last_fetched_at", { mode: "timestamp" }),
	lastError: text("last_error"),
	fetchIntervalMinutes: integer("fetch_interval_minutes").notNull().default(10080),
	filterKeywords: text("filter_keywords"),
	targetType: text("target_type", { enum: ["event", "news"] }),
	enableOgImageFallback: integer("enable_og_image_fallback", { mode: "boolean" })
		.notNull()
		.default(false),
	consecutiveErrors: integer("consecutive_errors").notNull().default(0),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
