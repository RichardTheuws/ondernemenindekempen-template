import type { ModerationAction } from "@/lib/community/types";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import { contentReports } from "./content-reports";
import { profileUsers } from "./profile-users";

/**
 * Publiek leesbare moderation log — transparency-pledge (PRD §0 principe 6,
 * §1.10). `resolution_notes` en reporter-info worden NIET geëxposeerd via
 * publieke endpoint; alleen `reason_public_text` is zichtbaar.
 *
 * ON DELETE RESTRICT op actor_id → mods kunnen niet hard-deleted worden
 * zolang hun acties in de log staan (audit-requirement).
 */
export const moderationLog = sqliteTable("moderation_log", {
	id: integer("id").primaryKey({ autoIncrement: true }),
	actorId: integer("actor_id")
		.notNull()
		.references(() => profileUsers.id, { onDelete: "restrict" }),
	actorRole: text("actor_role").notNull().$type<"admin" | "moderator" | "system">(),
	targetType: text("target_type")
		.notNull()
		.$type<"thread" | "comment" | "listing" | "user_profile" | "category">(),
	targetId: integer("target_id").notNull(),
	action: text("action").notNull().$type<ModerationAction>(),
	reasonCode: text("reason_code").notNull(),
	reasonPublicText: text("reason_public_text").notNull(),
	relatedReportId: integer("related_report_id").references(() => contentReports.id, {
		onDelete: "set null",
	}),
	createdAt: integer("created_at").notNull(),
});
