import type { ReportReason, ReportStatus } from "@/lib/community/types";
import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";
import { profileUsers } from "./profile-users";

/**
 * Polymorf content-report target (thread|comment|listing|user_profile).
 * Geen FK-constraint op target_id (kan niet polymorf in SQLite).
 *
 * UNIQUE (reporter_id, target_type, target_id) voorkomt spam-reporting
 * door één user. 2e report door zelfde user = 409 CONFLICT (PRD §1.9).
 *
 * `reporter_id` mag NULL worden bij GDPR-delete (ON DELETE SET NULL).
 */
export const contentReports = sqliteTable(
	"content_reports",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		reporterId: integer("reporter_id").references(() => profileUsers.id, {
			onDelete: "set null",
		}),
		targetType: text("target_type")
			.notNull()
			.$type<"thread" | "comment" | "listing" | "user_profile">(),
		targetId: integer("target_id").notNull(),
		reason: text("reason").notNull().$type<ReportReason>(),
		details: text("details"),
		status: text("status").notNull().default("open").$type<ReportStatus>(),
		resolvedBy: integer("resolved_by").references(() => profileUsers.id, { onDelete: "set null" }),
		resolvedAt: integer("resolved_at"),
		resolutionNotes: text("resolution_notes"),
		createdAt: integer("created_at").notNull(),
	},
	(table) => ({
		// Eén report per user per target (prevents report-spam).
		uniqueReporterTarget: uniqueIndex("idx_content_reports_unique").on(
			table.reporterId,
			table.targetType,
			table.targetId,
		),
	}),
);
