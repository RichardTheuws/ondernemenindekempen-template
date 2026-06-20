import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const gemeenten = sqliteTable("gemeenten", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	slug: text("slug").notNull().unique(),
	name: text("name").notNull(),
	province: text("province").notNull(),
	country: text("country", { enum: ["NL", "BE"] }).notNull(),
	description: text("description").notNull(),
	dorpen: text("dorpen", { mode: "json" }).$type<string[]>().notNull(),
	contactPhone: text("contact_phone"),
	contactName: text("contact_name"),
	website: text("website"),
	logoUrl: text("logo_url"),
	population: integer("population"),
	townHallAddress: text("town_hall_address"),
	townHallPhone: text("town_hall_phone"),
	townHallEmail: text("town_hall_email"),
	businessParks: text("business_parks", { mode: "json" }).$type<
		{ name: string; hectares?: number; description?: string }[]
	>(),
	associations: text("associations", { mode: "json" }).$type<
		{ name: string; website?: string; members?: number }[]
	>(),
	highlights: text("highlights"),
	sectors: text("sectors", { mode: "json" }).$type<string[]>(),
	transport: text("transport"),
	regionalCooperation: text("regional_cooperation"),
	status: text("status", { enum: ["active", "archived"] })
		.notNull()
		.default("active"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	claimedBy: integer("claimed_by").references(() => profileUsers.id),
});
