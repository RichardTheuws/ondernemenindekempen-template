import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Generic survey definition. Lives at /api/surveys/[slug]; the first one
 * ("v1-richting") asks visitors what direction OidK should evolve in.
 *
 * Status transitions: draft → live (when `starts_at` passes) → closed
 * (when `ends_at` passes OR manually by admin). Only `live` surveys accept
 * POST submissions.
 */
export const surveys = sqliteTable("surveys", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	title: text("title").notNull(),
	description: text("description").notNull(),
	status: text("status", { enum: ["draft", "live", "closed"] })
		.notNull()
		.default("draft"),
	startsAt: integer("starts_at", { mode: "timestamp" }),
	endsAt: integer("ends_at", { mode: "timestamp" }),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
