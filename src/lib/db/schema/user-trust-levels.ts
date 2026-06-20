import type { TrustLevel } from "@/lib/community/types";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Intern trust-level 0-3 per user. Nooit publiek zichtbaar
 * (PRD §0 principe 8). Beïnvloedt rate-limits, URL-whitelisting,
 * price-gating voor V&A.
 *
 * Berekend nightly via scripts/compute-trust-levels.ts + on-demand bij
 * profile-edit / report-resolve / 7d-stale login (PRD §11 Q3).
 *
 * Singleton per user (userId = PK).
 */
export const userTrustLevels = sqliteTable("user_trust_levels", {
	userId: integer("user_id")
		.primaryKey()
		.references(() => profileUsers.id, { onDelete: "cascade" }),
	level: integer("level").notNull().default(0).$type<TrustLevel>(),
	profileScore: integer("profile_score").notNull().default(0),
	activityScore: integer("activity_score").notNull().default(0),
	reportScore: integer("report_score").notNull().default(0),
	computedAt: integer("computed_at").notNull(),
	reasons: text("reasons", { mode: "json" }).$type<string[]>().notNull().default([]),
});
