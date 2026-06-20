import { sqlite } from "@/lib/db";

/**
 * Check if the FTS5 table exists.
 */
function hasFts(): boolean {
	try {
		const row = sqlite
			.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='businesses_fts'")
			.get() as { name: string } | undefined;
		return !!row;
	} catch {
		return false;
	}
}

let ftsAvailable: boolean | null = null;

function isFtsAvailable(): boolean {
	if (ftsAvailable === null) {
		ftsAvailable = hasFts();
	}
	return ftsAvailable;
}

/**
 * Shorten a search term to its likely Dutch stem for broader prefix matching.
 * "advocaat" → "advoca" (matches advocatuur, advocaten)
 * "bakkerij" → "bakker" (matches bakker, bakkerijen)
 * "installatie" → "installa" (matches installateur)
 */
function stemForPrefix(term: string): string {
	const len = term.length;
	if (len <= 4) return term;
	if (len <= 6) return term.slice(0, len - 1);
	if (len <= 9) return term.slice(0, len - 2);
	return term.slice(0, len - 3);
}

/**
 * Search businesses using FTS5. Returns matching business IDs ranked by relevance.
 * Falls back to null if FTS5 is not available.
 */
export function searchBusinessIds(query: string): number[] | null {
	if (!query.trim() || !isFtsAvailable()) {
		return null;
	}

	try {
		const terms = query
			.trim()
			.split(/\s+/)
			.filter((t) => t.length > 0)
			.map((term) => {
				const sanitized = term.replace(/["\*\(\)\+\-\^\~\:\{\}]/g, "");
				if (!sanitized) return "";
				return `${stemForPrefix(sanitized)}*`;
			})
			.filter((t) => t.length > 0)
			.join(" ");

		if (!terms) return null;

		const rows = sqlite
			.prepare(
				"SELECT rowid FROM businesses_fts WHERE businesses_fts MATCH ? ORDER BY rank LIMIT 500",
			)
			.all(terms) as Array<{ rowid: number }>;

		return rows.map((r) => r.rowid);
	} catch {
		return null;
	}
}

/**
 * Rebuild the FTS5 index. Call after creating, updating, or deleting a business.
 */
export function rebuildFts(): void {
	try {
		// Check if FTS table exists
		const exists = sqlite
			.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name='businesses_fts'")
			.get();
		if (!exists) return;

		// Clear and repopulate FTS index (contentless FTS5 requires special command)
		sqlite.exec("INSERT INTO businesses_fts(businesses_fts) VALUES('delete-all');");

		const rows = sqlite
			.prepare(`
				SELECT
					b.id,
					b.name,
					COALESCE(b.short_description, '') as short_description,
					COALESCE(b.long_description, '') as long_description,
					COALESCE(b.city, '') || ' ' || COALESCE(cat_agg.names, '') || ' ' || COALESCE(tag_agg.names, '') as tag_names
				FROM businesses b
				LEFT JOIN (
					SELECT bc.business_id, GROUP_CONCAT(c.name, ' ') as names
					FROM business_categories bc
					JOIN categories c ON bc.category_id = c.id
					GROUP BY bc.business_id
				) cat_agg ON b.id = cat_agg.business_id
				LEFT JOIN (
					SELECT bt.business_id, GROUP_CONCAT(t.name, ' ') as names
					FROM business_tags bt
					JOIN tags t ON bt.tag_id = t.id
					GROUP BY bt.business_id
				) tag_agg ON b.id = tag_agg.business_id
				WHERE b.status = 'active'
			`)
			.all() as Array<{
			id: number;
			name: string;
			short_description: string;
			long_description: string;
			tag_names: string;
		}>;

		const insertStmt = sqlite.prepare(
			"INSERT INTO businesses_fts(rowid, name, short_description, long_description, tag_names) VALUES (?, ?, ?, ?, ?)",
		);

		const insertAll = sqlite.transaction(() => {
			for (const row of rows) {
				insertStmt.run(
					row.id,
					row.name,
					row.short_description,
					row.long_description,
					row.tag_names,
				);
			}
		});

		insertAll();
		ftsAvailable = true;
	} catch {
		// If rebuild fails, mark FTS as unavailable
		ftsAvailable = false;
	}
}
