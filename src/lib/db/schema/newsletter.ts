import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { subscribers } from "./subscribers";

export const newsletterCampaigns = sqliteTable("newsletter_campaigns", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	subject: text("subject").notNull(),
	bodyHtml: text("body_html").notNull(),
	bodyText: text("body_text"),
	status: text("status", { enum: ["draft", "sending", "sent", "failed"] })
		.notNull()
		.default("draft"),
	totalRecipients: integer("total_recipients").notNull().default(0),
	sentCount: integer("sent_count").notNull().default(0),
	failedCount: integer("failed_count").notNull().default(0),
	startedAt: integer("started_at", { mode: "timestamp" }),
	completedAt: integer("completed_at", { mode: "timestamp" }),
	createdBy: integer("created_by"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	updatedAt: integer("updated_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});

export const newsletterSends = sqliteTable("newsletter_sends", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	campaignId: integer("campaign_id")
		.notNull()
		.references(() => newsletterCampaigns.id, { onDelete: "cascade" }),
	subscriberId: integer("subscriber_id")
		.notNull()
		.references(() => subscribers.id, { onDelete: "cascade" }),
	status: text("status", { enum: ["pending", "sent", "failed", "bounced"] })
		.notNull()
		.default("pending"),
	sentAt: integer("sent_at", { mode: "timestamp" }),
	error: text("error"),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
});
