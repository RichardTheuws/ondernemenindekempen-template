import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const associations = sqliteTable("associations", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	name: text("name").notNull(),
	url: text("url"),
	description: text("description").notNull(),
	location: text("location").notNull(),
	section: text("section", {
		enum: [
			"koepel",
			"lokaal-nl",
			"lokaal-be",
			"bni",
			"jong",
			"vrouwen",
			"service",
			"regionaal",
			"toerisme",
			"winkeliers",
		],
	}).notNull(),
	logoUrl: text("logo_url"),
	contactPhone: text("contact_phone"),
	contactName: text("contact_name"),
	status: text("status", { enum: ["active", "archived"] })
		.notNull()
		.default("active"),
	sortOrder: integer("sort_order").notNull().default(0),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	claimedBy: integer("claimed_by").references(() => profileUsers.id),
	feedUrl: text("feed_url"),
	feedType: text("feed_type", { enum: ["rss", "atom", "ical", "scraper"] }),
});
