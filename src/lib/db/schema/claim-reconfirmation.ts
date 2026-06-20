import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { claims } from "./claims";

// Per-ontvanger gerendeerde herzienings-mail voor de magic-link claims uit april-2026
// die mogelijk door email security-scanners zijn geactiveerd. Eén rij = één mail aan
// één persoon, met een unieke confirmation-token waarmee de claim kan worden bevestigd
// of ingetrokken. Status-flow:
//   pending → sent → (confirmed | withdrawn | expired | bounced)
//
// Pattern is geënt op outreach_drafts en press_releases: admin reviewt + verstuurt
// vanuit /admin/claims/herziening, niet via CLI .eml-files.

export const claimReconfirmationDrafts = sqliteTable("claim_reconfirmation_drafts", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	claimId: integer("claim_id")
		.notNull()
		.references(() => claims.id),
	businessId: integer("business_id").notNull(),
	businessName: text("business_name").notNull(),
	toEmail: text("to_email").notNull(),
	toName: text("to_name"),
	subjectRendered: text("subject_rendered").notNull(),
	bodyRendered: text("body_rendered").notNull(),
	confirmationToken: text("confirmation_token").notNull().unique(),
	expiresAt: integer("expires_at").notNull(),
	status: text("status", {
		enum: ["pending", "sent", "confirmed", "withdrawn", "expired", "bounced"],
	})
		.notNull()
		.default("pending"),
	sentAt: integer("sent_at"),
	confirmedAt: integer("confirmed_at"),
	withdrawnAt: integer("withdrawn_at"),
	bounceReason: text("bounce_reason"),
	createdAt: integer("created_at")
		.notNull()
		.$defaultFn(() => Math.floor(Date.now() / 1000)),
});
