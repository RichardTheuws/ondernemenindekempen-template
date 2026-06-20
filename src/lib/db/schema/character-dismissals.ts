import { integer, sqliteTable, text, uniqueIndex } from "drizzle-orm/sqlite-core";

/**
 * Tracks when the page "character" (assistant UI element) has been dismissed.
 *
 * `visitorHash` comes from a HTTP-only cookie (TTL 90d) — NOT from
 * ip+ua hashing, because we want re-show logic to survive IP changes on the
 * same device. Each (visitor, pagePath) pair is unique.
 *
 * `pagePath = NULL` means "dismissed site-wide"; a nullable value in a
 * unique index is allowed in SQLite (NULLs are considered distinct), so we
 * enforce uniqueness at the application layer for the site-wide case via
 * a check-then-insert in the /api/character/dismiss route.
 */
export const characterDismissals = sqliteTable(
	"character_dismissals",
	{
		id: integer("id").primaryKey({ autoIncrement: true }),
		visitorHash: text("visitor_hash").notNull(),
		pagePath: text("page_path"),
		dismissedAt: integer("dismissed_at", { mode: "timestamp" })
			.notNull()
			.$defaultFn(() => new Date()),
	},
	(table) => ({
		uniqueVisitorPath: uniqueIndex("idx_character_dismissals_visitor_path").on(
			table.visitorHash,
			table.pagePath,
		),
	}),
);
