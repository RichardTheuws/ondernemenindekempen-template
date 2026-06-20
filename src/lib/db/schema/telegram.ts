import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

export const telegramLinks = sqliteTable("telegram_links", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	profileUserId: integer("profile_user_id")
		.notNull()
		.unique()
		.references(() => profileUsers.id, { onDelete: "cascade" }),
	telegramChatId: integer("telegram_chat_id").notNull(),
	telegramUsername: text("telegram_username"),
	linkedAt: integer("linked_at").notNull(),
});

export const telegramLinkTokens = sqliteTable("telegram_link_tokens", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	profileUserId: integer("profile_user_id")
		.notNull()
		.references(() => profileUsers.id, { onDelete: "cascade" }),
	token: text("token").notNull().unique(),
	expiresAt: integer("expires_at").notNull(),
	usedAt: integer("used_at"),
	createdAt: integer("created_at").notNull(),
});

export const telegramReplyContexts = sqliteTable("telegram_reply_contexts", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	telegramChatId: integer("telegram_chat_id").notNull(),
	contextType: text("context_type", {
		enum: ["conversation", "conversation_user", "email", "report"],
	}).notNull(),
	contextId: integer("context_id").notNull(),
	createdAt: integer("created_at").notNull(),
	expiresAt: integer("expires_at").notNull(),
});
