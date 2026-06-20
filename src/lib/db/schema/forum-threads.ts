import type { Country, ThreadStatus } from "@/lib/community/types";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { forumCategories } from "./forum-categories";
import { profileUsers } from "./profile-users";

/**
 * Forum threads. body = markdown source, bodyHtml = sanitised server-rendered.
 * Counter columns (`commentCount`, `reactionCount`, `reportCount`) are
 * denormalised and maintained by the API layer (see PRD brief-05 §1.2).
 *
 * Soft-delete via `deletedAt` — hard-delete only via GDPR-flow (see §4.18).
 * ON DELETE RESTRICT on category + author = mods MUST relocate content before
 * dropping either.
 */
export const forumThreads = sqliteTable(
	"forum_threads",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		categoryId: integer("category_id")
			.notNull()
			.references(() => forumCategories.id, { onDelete: "restrict" }),
		authorId: integer("author_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "restrict" }),
		slug: text("slug").notNull(),
		title: text("title").notNull(),
		body: text("body").notNull(),
		bodyHtml: text("body_html").notNull(),
		status: text("status").notNull().default("published").$type<ThreadStatus>(),
		isAnonymous: integer("is_anonymous", { mode: "boolean" }).notNull().default(false),
		isPinned: integer("is_pinned", { mode: "boolean" }).notNull().default(false),
		isLocked: integer("is_locked", { mode: "boolean" }).notNull().default(false),
		country: text("country").$type<Country>(),
		viewCount: integer("view_count").notNull().default(0),
		commentCount: integer("comment_count").notNull().default(0),
		reactionCount: integer("reaction_count").notNull().default(0),
		reportCount: integer("report_count").notNull().default(0),
		lastActivityAt: integer("last_activity_at").notNull(),
		createdAt: integer("created_at").notNull(),
		updatedAt: integer("updated_at").notNull(),
		deletedAt: integer("deleted_at"),
	},
	(table) => ({
		// Slug unique scoped to category (PRD §1.2: zelfde slug mag wel in andere categorie).
		uniqueCategorySlug: uniqueIndex("idx_forum_threads_cat_slug").on(table.categoryId, table.slug),
	}),
);
