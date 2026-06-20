import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const businessReports = sqliteTable("business_reports", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	reason: text("reason", {
		enum: ["closed", "incorrect", "spam", "other"],
	}).notNull(),
	description: text("description"),
	reporterEmail: text("reporter_email"),
	reporterIp: text("reporter_ip").notNull(),
	status: text("status", {
		enum: ["open", "in_progress", "resolved", "dismissed"],
	})
		.notNull()
		.default("open"),
	adminNotes: text("admin_notes"),
	telegramMsgId: integer("telegram_msg_id"),
	resolvedAt: integer("resolved_at"),
	createdAt: integer("created_at").notNull(),
});

export const feedback = sqliteTable("feedback", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	type: text("type", {
		enum: ["bug", "suggestie", "vraag"],
	}).notNull(),
	description: text("description").notNull(),
	reporterEmail: text("reporter_email"),
	pageUrl: text("page_url"),
	userAgent: text("user_agent"),
	reporterIp: text("reporter_ip").notNull(),
	status: text("status", {
		enum: ["open", "in_behandeling", "afgehandeld"],
	})
		.notNull()
		.default("open"),
	adminNotes: text("admin_notes"),
	telegramMsgId: integer("telegram_msg_id"),
	createdAt: integer("created_at").notNull(),
});
