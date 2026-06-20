import type { NotificationChannel, NotificationEventType } from "@/lib/community/types";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Granulaire per-user × per-channel × per-event-type notificatie-voorkeur.
 * UI toont dit als 13×3 grid (met digest_daily/weekly verborgen — die zijn
 * delivery-modes, niet events).
 *
 * Defaults gezet in onboarding-step 3, zie defaultNotificationMatrix()
 * in community/types.ts.
 *
 * PRD brief-05 §1.12.
 */
export const notificationPreferences = sqliteTable(
	"notification_preferences",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		userId: integer("user_id")
			.notNull()
			.references(() => profileUsers.id, { onDelete: "cascade" }),
		channel: text("channel").notNull().$type<NotificationChannel>(),
		eventType: text("event_type").notNull().$type<NotificationEventType>(),
		enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
		updatedAt: integer("updated_at").notNull(),
	},
	(table) => ({
		// Eén rij per user × channel × event.
		uniquePreference: uniqueIndex("idx_notif_prefs_unique").on(
			table.userId,
			table.channel,
			table.eventType,
		),
	}),
);
