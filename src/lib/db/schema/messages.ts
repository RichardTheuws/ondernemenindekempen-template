import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const messages = sqliteTable("messages", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	claimId: integer("claim_id"),
	direction: text("direction", {
		enum: ["outgoing", "incoming", "internal"],
	})
		.notNull()
		.default("outgoing"),
	subject: text("subject"),
	body: text("body").notNull(),
	templateId: text("template_id"),
	whatsappSent: integer("whatsapp_sent", { mode: "boolean" }).notNull().default(false),
	emailSent: integer("email_sent", { mode: "boolean" }).notNull().default(false),
	senderEmail: text("sender_email"),
	recipientEmail: text("recipient_email"),
	htmlBody: text("html_body"),
	readAt: integer("read_at", { mode: "timestamp" }),
	createdBy: integer("created_by"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});

export const messageTemplates = sqliteTable("message_templates", {
	id: text("id").primaryKey(),
	name: text("name").notNull(),
	subject: text("subject").notNull(),
	body: text("body").notNull(),
	category: text("category", {
		enum: ["claim", "info", "update", "general"],
	}).notNull(),
	sortOrder: integer("sort_order").notNull().default(0),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
