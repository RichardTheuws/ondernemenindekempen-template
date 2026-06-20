import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const entityNews = sqliteTable("entity_news", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	title: text("title").notNull(),
	slug: text("slug").notNull().unique(),
	content: text("content").notNull(),
	imageUrl: text("image_url"),
	publishedAt: integer("published_at", { mode: "timestamp" }),
	createdBy: integer("created_by")
		.notNull()
		.references(() => profileUsers.id),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	status: text("status", { enum: ["draft", "published"] })
		.notNull()
		.default("published"),
	isExternal: integer("is_external", { mode: "boolean" }).notNull().default(false),
	externalUrl: text("external_url"),
});
