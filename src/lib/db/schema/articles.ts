import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const articles = sqliteTable("articles", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	title: text("title").notNull(),
	excerpt: text("excerpt"),
	content: text("content").notNull(),
	author: text("author").notNull().default("Richard Theuws"),
	category: text("category", {
		enum: [
			"ondernemen",
			"starten",
			"team",
			"regio",
			"financien",
			"juridisch",
			"marketing",
			"vastgoed",
			"subsidies",
			"digitaal",
			"ai",
			"platform",
		],
	}).notNull(),
	featuredImage: text("featured_image"),
	publishedAt: integer("published_at", { mode: "timestamp" }),
	metaDescription: text("meta_description"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
