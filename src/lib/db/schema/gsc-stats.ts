import { integer, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

/**
 * Search-engine analytics, daily granularity. `provider` discriminates
 * 'gsc' (Google Search Console) from 'bing' (Bing Webmaster, future import),
 * so both feed the same admin tab.
 *
 * One row per (provider, date, query) / (provider, date, page). Upserted by
 * `ingestGsc()` in src/lib/gsc-client.ts. The UNIQUE indexes that back the
 * ON CONFLICT upsert live in scripts/setup-all-tables.ts (canonical for prod).
 */
export const gscQueriesDaily = sqliteTable("gsc_queries_daily", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	provider: text("provider").notNull().default("gsc"),
	date: text("date").notNull(), // YYYY-MM-DD (GSC dimension)
	query: text("query").notNull(),
	clicks: integer("clicks").notNull().default(0),
	impressions: integer("impressions").notNull().default(0),
	ctr: real("ctr").notNull().default(0),
	position: real("position").notNull().default(0),
	createdAt: integer("created_at").notNull(),
});

export const gscPagesDaily = sqliteTable("gsc_pages_daily", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	provider: text("provider").notNull().default("gsc"),
	date: text("date").notNull(),
	page: text("page").notNull(),
	clicks: integer("clicks").notNull().default(0),
	impressions: integer("impressions").notNull().default(0),
	ctr: real("ctr").notNull().default(0),
	position: real("position").notNull().default(0),
	createdAt: integer("created_at").notNull(),
});

/**
 * Exact daily site totals (date-only dimension, un-capped). The top-N query/page
 * tables would undercount totals when summed, so KPI totals + weekly trend read
 * from here instead.
 */
export const gscTotalsDaily = sqliteTable("gsc_totals_daily", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	provider: text("provider").notNull().default("gsc"),
	date: text("date").notNull(),
	clicks: integer("clicks").notNull().default(0),
	impressions: integer("impressions").notNull().default(0),
	ctr: real("ctr").notNull().default(0),
	position: real("position").notNull().default(0),
	createdAt: integer("created_at").notNull(),
});

/** One row per provider: tracks last ingest run for the 6h freshness gate. */
export const gscIngestState = sqliteTable("gsc_ingest_state", {
	provider: text("provider").primaryKey(),
	lastRunAt: integer("last_run_at"),
	lastStatus: text("last_status"),
	lastMessage: text("last_message"),
	lastDataDate: text("last_data_date"),
});
