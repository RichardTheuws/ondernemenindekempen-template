import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { adminUsers } from "./admin";
import { profileUsers } from "./profile-users";

export const claims = sqliteTable("claims", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	entityType: text("entity_type", {
		enum: ["business", "association", "gemeente"],
	}).notNull(),
	entityId: integer("entity_id").notNull(),
	claimantId: integer("claimant_id")
		.notNull()
		.references(() => profileUsers.id),
	status: text("status", {
		enum: [
			"pending",
			"verification_sent",
			"verified",
			"approved",
			"rejected",
			"revoked",
			// Verdachte magic-link claims uit april-2026 outreach die mogelijk door
			// email security-scanners zijn geactiveerd (GET-only flow vóór v1.43.0).
			// Wachten op herzienings-mail-bevestiging; na 30d auto-revoked.
			"pending_confirmation",
		],
	})
		.notNull()
		.default("pending"),
	verificationMethod: text("verification_method", {
		enum: ["whatsapp", "domain_meta", "kvk", "admin_manual"],
	}),
	verificationToken: text("verification_token"),
	verificationData: text("verification_data", { mode: "json" }).$type<Record<string, unknown>>(),
	adminNotes: text("admin_notes"),
	requestedAt: integer("requested_at", { mode: "timestamp" })
		.notNull()
		.$defaultFn(() => new Date()),
	verifiedAt: integer("verified_at", { mode: "timestamp" }),
	decidedAt: integer("decided_at", { mode: "timestamp" }),
	decidedBy: integer("decided_by").references(() => adminUsers.id),
	managementType: text("management_type", {
		enum: ["owner", "manager"],
	}).default("owner"),
	clientEmail: text("client_email"),
	clientNotifiedAt: integer("client_notified_at", { mode: "timestamp" }),
	clientObjection: integer("client_objection").default(0),
});
