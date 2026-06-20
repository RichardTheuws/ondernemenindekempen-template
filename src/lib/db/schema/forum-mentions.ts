import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * @-mentions geresolved uit body bij POST/PATCH van thread/comment.
 * Regex `@([a-z0-9\-]{3,60})` → lookup op profile_users.username.
 * Niet-bestaande handles renderen als plaintext, geen DB-rij (PRD §4.11).
 *
 * Polymorfe sourceType (thread|comment): geen FK-constraint mogelijk.
 * Accepteer orphan-risico bij hard-delete (zeldzaam, soft-delete default).
 */
export const forumMentions = sqliteTable(
	"forum_mentions",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		sourceType: text("source_type").notNull().$type<"thread" | "comment">(),
		sourceId: integer("source_id").notNull(),
		mentionedUserId: integer("mentioned_user_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "cascade" }),
		createdAt: integer("created_at").notNull(),
		notifiedAt: integer("notified_at"),
	},
	(table) => ({
		uniqueMention: uniqueIndex("idx_forum_mentions_unique").on(
			table.sourceType,
			table.sourceId,
			table.mentionedUserId,
		),
	}),
);
