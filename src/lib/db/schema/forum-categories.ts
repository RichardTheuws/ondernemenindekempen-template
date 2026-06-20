import type { CategoryCountryScope, Pillar, TrustLevel } from "@/lib/community/types";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Forum categories grouped into 5 pillars (community, vakgebied, crossborder,
 * regio, help). 12 categories are seeded via scripts/seed-forum-categories.ts.
 * Tellers (`threadCount`, `lastActivityAt`) zijn denormalised en worden
 * onderhouden door de thread/comment-handlers (v2 maakt hier triggers van).
 *
 * Source of truth: PRD brief-05 §1.1.
 */
export const forumCategories = sqliteTable("forum_categories", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	name: text("name").notNull(),
	description: text("description"),
	parentId: integer("parent_id"),
	pillar: text("pillar").notNull().$type<Pillar>(),
	moderatorGroupId: integer("moderator_group_id").references(() => profileUsers.id, {
		onDelete: "set null",
	}),
	sortOrder: integer("sort_order").notNull().default(0),
	isBtwHelpdesk: integer("is_btw_helpdesk", { mode: "boolean" }).notNull().default(false),
	isAnonymousAllowed: integer("is_anonymous_allowed", { mode: "boolean" }).notNull().default(false),
	countryScope: text("country_scope").notNull().default("all").$type<CategoryCountryScope>(),
	minTrustLevel: integer("min_trust_level").notNull().default(0).$type<TrustLevel>(),
	threadCount: integer("thread_count").notNull().default(0),
	lastActivityAt: integer("last_activity_at"),
	createdAt: integer("created_at").notNull(),
});
