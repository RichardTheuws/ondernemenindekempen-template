import { integer, primaryKey, sqliteTable } from "drizzle-orm/sqlite-core";
import { businesses } from "./businesses";
import { categories } from "./categories";
import { tags } from "./tags";

export const businessCategories = sqliteTable(
	"business_categories",
	{
		businessId: integer("business_id")
			.notNull()
			.references(() => businesses.id, { onDelete: "cascade" }),
		categoryId: integer("category_id")
			.notNull()
			.references(() => categories.id, { onDelete: "cascade" }),
	},
	(table) => [primaryKey({ columns: [table.businessId, table.categoryId] })],
);

export const businessTags = sqliteTable(
	"business_tags",
	{
		businessId: integer("business_id")
			.notNull()
			.references(() => businesses.id, { onDelete: "cascade" }),
		tagId: integer("tag_id")
			.notNull()
			.references(() => tags.id, { onDelete: "cascade" }),
	},
	(table) => [primaryKey({ columns: [table.businessId, table.tagId] })],
);
