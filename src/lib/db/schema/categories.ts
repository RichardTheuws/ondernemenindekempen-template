import { type AnySQLiteColumn, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const categories = sqliteTable("categories", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	name: text("name").notNull(),
	parentId: integer("parent_id").references((): AnySQLiteColumn => categories.id),
	description: text("description"),
	icon: text("icon"),
	sortOrder: integer("sort_order").notNull().default(0),
});
