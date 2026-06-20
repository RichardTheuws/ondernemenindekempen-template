import type { DigestFrequency, NotificationLevel } from "@/lib/community/types";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Subscriptions zijn polymorf (category of thread). Acceptabel hier: geen
 * kinderen, stale entries zijn cosmetisch — gewoon negeren bij target-delete.
 *
 * PRD brief-05 §1.5. Default bij nieuwe user: auto-subscribe op 'algemeen'
 * + branche-matchende categorie, level='mentions', digest='weekly'.
 */
export const forumSubscriptions = sqliteTable(
	"forum_subscriptions",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		userId: integer("user_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "cascade" }),
		targetType: text("target_type").notNull().$type<"category" | "thread">(),
		targetId: integer("target_id").notNull(),
		notificationLevel: text("notification_level")
			.notNull()
			.default("mentions")
			.$type<NotificationLevel>(),
		digestFrequency: text("digest_frequency").notNull().default("weekly").$type<DigestFrequency>(),
		mutedUntil: integer("muted_until"),
		createdAt: integer("created_at").notNull(),
	},
	(table) => ({
		uniqueTarget: uniqueIndex("idx_forum_subs_unique").on(
			table.userId,
			table.targetType,
			table.targetId,
		),
	}),
);
