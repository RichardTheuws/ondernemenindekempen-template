import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Public roadmap items — what visitors and members can see and vote on.
 * Admin promotes items idea -> planned -> in_progress -> live -> archived.
 * `voteCountCached` is denormalised for cheap GET /api/roadmap sorting and
 * updated atomically in POST /api/roadmap/vote; the authoritative count is
 * always SELECT COUNT(*) FROM roadmap_votes, so the cache can be rebuilt.
 */
export const roadmapItems = sqliteTable("roadmap_items", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	title: text("title").notNull(),
	description: text("description").notNull(),
	pillar: text("pillar", {
		enum: [
			"profielen",
			"leden",
			"community",
			"content",
			"zoeken",
			"communicatie",
			"data",
			"platform",
		],
	}).notNull(),
	audience: text("audience", {
		enum: ["visitor", "claimed_business", "association_owner", "member", "admin", "all"],
	}).notNull(),
	complexity: text("complexity", { enum: ["S", "M", "L", "XL"] }).notNull(),
	status: text("status", {
		enum: ["idea", "planned", "in_progress", "live", "archived"],
	})
		.notNull()
		.default("idea"),
	priorityOrder: integer("priority_order").notNull().default(0),
	voteCountCached: integer("vote_count_cached").notNull().default(0),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
