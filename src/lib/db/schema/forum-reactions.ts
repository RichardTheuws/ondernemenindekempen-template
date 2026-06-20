import type { ReactionEmoji } from "@/lib/community/types";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { forumComments } from "./forum-comments";
import { forumThreads } from "./forum-threads";
import { profileUsers } from "./profile-users";

/**
 * Aparte tabellen voor thread- en comment-reactions — NIET polymorf.
 * Rationale (PRD brief-05 §1.4 + Q1 in §11): SQLite kan geen polymorfe FKs
 * uitdrukken, dus polymorf = geen ON DELETE CASCADE = orphan-bugs.
 * Twee tabellen kosten 20 regels DDL maar behouden referentiële integriteit.
 *
 * 6 zakelijke emojis (interesse, samenwerken, vraag, tip, lokaal, bedankt) —
 * bewust GEEN 👍/👎 (polarisatie) en GEEN 😂🔥💀 (casual).
 */

export const forumThreadReactions = sqliteTable(
	"forum_thread_reactions",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		threadId: integer("thread_id")
			.notNull()
			.references(() => forumThreads.id, { onDelete: "cascade" }),
		userId: integer("user_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "cascade" }),
		emoji: text("emoji").notNull().$type<ReactionEmoji>(),
		createdAt: integer("created_at").notNull(),
	},
	(table) => ({
		// Eén reactie per user per emoji per thread (toggle-behaviour).
		uniqueUserEmoji: uniqueIndex("idx_forum_thread_reactions_unique").on(
			table.threadId,
			table.userId,
			table.emoji,
		),
	}),
);

export const forumCommentReactions = sqliteTable(
	"forum_comment_reactions",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		commentId: integer("comment_id")
			.notNull()
			.references(() => forumComments.id, { onDelete: "cascade" }),
		userId: integer("user_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "cascade" }),
		emoji: text("emoji").notNull().$type<ReactionEmoji>(),
		createdAt: integer("created_at").notNull(),
	},
	(table) => ({
		uniqueUserEmoji: uniqueIndex("idx_forum_comment_reactions_unique").on(
			table.commentId,
			table.userId,
			table.emoji,
		),
	}),
);
