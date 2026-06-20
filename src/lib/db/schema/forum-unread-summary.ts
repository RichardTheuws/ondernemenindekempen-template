import { integer, sqliteTable } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Per-user aggregate teller voor unread forum-activiteit. Schaalt O(1) op
 * read — update-kosten zijn 1 write per subscriber per post (triviaal
 * voor SQLite, zie PRD §7.3).
 *
 * Alternatief (realtime COUNT met JOIN over subscriptions) was verworpen
 * omdat homepage-category-count dezelfde les al gaf: 15s query bij 32K rijen.
 *
 * Singleton per user (userId = PK).
 */
export const forumUnreadSummary = sqliteTable("forum_unread_summary", {
	userId: integer("user_id")
		.primaryKey()
		.references(() => profileUsers.id, { onDelete: "cascade" }),
	unreadCount: integer("unread_count").notNull().default(0),
	mentionCount: integer("mention_count").notNull().default(0),
	updatedAt: integer("updated_at").notNull(),
});
