import type { CommentStatus } from "@/lib/community/types";
import { type AnySQLiteColumn, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { forumThreads } from "./forum-threads";
import { profileUsers } from "./profile-users";

/**
 * Forum comments. 1-level nesting: `parentCommentId` alleen naar een top-level
 * comment (waarvan parent_comment_id IS NULL); diepere nesting is in de API
 * geblokkeerd (zie PRD brief-05 §1.3).
 *
 * ON DELETE CASCADE op threadId = delete van een thread verwijdert comments;
 * parent-comment-delete zet children's parent_comment_id op NULL (niet cascade,
 * zodat replies niet per ongeluk verloren gaan).
 */
export const forumComments = sqliteTable("forum_comments", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	threadId: integer("thread_id")
		.notNull()
		.references(() => forumThreads.id, { onDelete: "cascade" }),
	authorId: integer("author_id")
		.notNull()
		.references(() => profileUsers.id, { onDelete: "restrict" }),
	parentCommentId: integer("parent_comment_id").references(
		(): AnySQLiteColumn => forumComments.id,
		{ onDelete: "set null" },
	),
	body: text("body").notNull(),
	bodyHtml: text("body_html").notNull(),
	status: text("status").notNull().default("published").$type<CommentStatus>(),
	isAnonymous: integer("is_anonymous", { mode: "boolean" }).notNull().default(false),
	reactionCount: integer("reaction_count").notNull().default(0),
	reportCount: integer("report_count").notNull().default(0),
	createdAt: integer("created_at").notNull(),
	editedAt: integer("edited_at"),
	deletedAt: integer("deleted_at"),
});
