import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const subscribers = sqliteTable("subscribers", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	email: text("email").notNull().unique(),
	name: text("name"),
	gemeente: text("gemeente"),
	// "pending" = awaiting double opt-in confirmation
	// "active" = confirmed, receives newsletters
	// "unsubscribed" = opted out
	status: text("status", { enum: ["pending", "active", "unsubscribed"] })
		.notNull()
		.default("pending"),
	token: text("token").notNull(),
	// Cryptographically random token (64 hex chars = 32 bytes) for the confirmation link.
	// Nullable: cleared once confirmation succeeds to prevent re-use.
	confirmToken: text("confirm_token"),
	// Timestamp when the subscriber confirmed the double opt-in. Nullable until confirmed.
	// Newsletter sending MUST filter on `status = 'active' AND confirmed_at IS NOT NULL`.
	confirmedAt: integer("confirmed_at", { mode: "timestamp" }),
	createdAt: integer("created_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	unsubscribedAt: integer("unsubscribed_at", { mode: "timestamp" }),
});
