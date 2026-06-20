import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

const VALID_PILLARS = new Set([
	"profielen",
	"leden",
	"community",
	"content",
	"zoeken",
	"communicatie",
	"data",
	"platform",
]);

/**
 * GET /api/roadmap
 *
 * Returns a sorted list of roadmap items for the public roadmap page and
 * the floating character widget. Hides `idea` / `archived` unless explicitly
 * requested via ?status=all (admin dashboards should use /api/admin/roadmap).
 *
 * Query params:
 *   - pillar: filter to a single pillar (see VALID_PILLARS)
 *   - status: comma-separated list, default "planned,in_progress,live"
 *
 * Sort order: vote_count_cached DESC, priority_order ASC, id ASC (stable).
 */
export async function GET(request: Request) {
	const { searchParams } = new URL(request.url);
	const pillarParam = searchParams.get("pillar");
	const statusParam = searchParams.get("status");

	const pillars = pillarParam && VALID_PILLARS.has(pillarParam) ? [pillarParam] : null;

	// Whitelist statuses to avoid SQL injection via this path.
	const validStatuses = new Set(["idea", "planned", "in_progress", "live", "archived"]);
	const allStatuses = ["idea", "planned", "in_progress", "live"];
	let statuses: string[];
	if (statusParam === "all") {
		statuses = allStatuses;
	} else if (statusParam) {
		statuses = statusParam
			.split(",")
			.map((s) => s.trim())
			.filter((s) => validStatuses.has(s));
	} else {
		statuses = ["planned", "in_progress", "live"];
	}

	if (statuses.length === 0) {
		return NextResponse.json({ items: [] });
	}

	const statusPlaceholders = statuses.map(() => "?").join(",");
	const pillarClause = pillars ? "AND pillar = ?" : "";
	const params: Array<string> = [...statuses];
	if (pillars) params.push(pillars[0]);

	const rows = sqlite
		.prepare(
			`SELECT id, slug, title, description, pillar, audience, complexity, status,
			        priority_order, vote_count_cached, created_at, updated_at
			 FROM roadmap_items
			 WHERE status IN (${statusPlaceholders}) ${pillarClause}
			 ORDER BY vote_count_cached DESC, priority_order ASC, id ASC`,
		)
		.all(...params);

	return NextResponse.json({ items: rows });
}
