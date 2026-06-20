import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const profileEditHistory = sqliteTable("profile_edit_history", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	userId: integer("user_id")
		.notNull()
		.references(() => profileUsers.id),
	fieldName: text("field_name").notNull(),
	oldValue: text("old_value"),
	newValue: text("new_value"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
