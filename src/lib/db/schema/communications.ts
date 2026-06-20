import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const conversations = sqliteTable("conversations", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	subject: text("subject").notNull(),
	participantOne: integer("participant_one").notNull(),
	participantTwo: integer("participant_two").notNull(),
	isAdminThread: integer("is_admin_thread").notNull().default(0),
	lastMessageAt: integer("last_message_at").notNull(),
	status: text("status", { enum: ["active", "archived"] })
		.notNull()
		.default("active"),
	createdAt: integer("created_at").notNull(),
	// Community v1 — PRD brief-05 §1.16 / §3.1.
	// JSON context; bv. { type: "classifieds_contact", listingId: 42 } voor
	// V&A-contact-handoff. Nullable — bestaande conversations hebben geen context.
	context: text("context", { mode: "json" }).$type<
		| {
				type: "classifieds_contact";
				listingId: number;
		  }
		| Record<string, unknown>
	>(),
});

export const conversationMessages = sqliteTable("conversation_messages", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	conversationId: integer("conversation_id")
		.notNull()
		.references(() => conversations.id, { onDelete: "cascade" }),
	senderId: integer("sender_id").notNull(),
	body: text("body").notNull(),
	readAt: integer("read_at"),
	telegramMsgId: integer("telegram_msg_id"),
	createdAt: integer("created_at").notNull(),
});
