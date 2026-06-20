import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const ALLOWED_KINDS = new Set(["verenigingen", "gastpost", "citation", "press", "overig"]);
const ALLOWED_STATUSES = new Set(["pending", "live", "dead", "lost"]);
const ALLOWED_REL = new Set(["dofollow", "nofollow", "unknown"]);

interface Body {
	kind: string;
	campaign?: string;
	sourceDraftId?: string;
	platformName: string;
	backlinkUrl: string;
	targetUrl?: string;
	anchorText?: string;
	relAttribute?: string;
	placedAt?: string;
	status?: string;
	performanceNotes?: string;
	notes?: string;
}

function parsePlacedAt(input: string | undefined): number | null {
	if (!input) return null;
	const ms = Date.parse(input);
	if (Number.isNaN(ms)) return null;
	return Math.floor(ms / 1000);
}

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const body = (await request.json()) as Body;

	if (!body.kind || !ALLOWED_KINDS.has(body.kind)) {
		return new Response("Ongeldige kind", { status: 400 });
	}
	if (!body.platformName?.trim()) {
		return new Response("Platform-naam is verplicht", { status: 400 });
	}
	if (!body.backlinkUrl?.trim()) {
		return new Response("Backlink-URL is verplicht", { status: 400 });
	}

	const status = body.status && ALLOWED_STATUSES.has(body.status) ? body.status : "pending";
	const rel =
		body.relAttribute && ALLOWED_REL.has(body.relAttribute) ? body.relAttribute : "unknown";
	const sourceDraftId = body.sourceDraftId ? Number(body.sourceDraftId) : null;
	const placedAt = parsePlacedAt(body.placedAt);
	const now = Math.floor(Date.now() / 1000);

	const result = sqlite
		.prepare(
			`INSERT INTO outreach_backlinks
			 (kind, campaign, source_draft_id, platform_name, backlink_url, target_url, anchor_text,
			  rel_attribute, placed_at, status, performance_notes, notes, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.run(
			body.kind,
			body.campaign?.trim() || null,
			Number.isFinite(sourceDraftId) ? sourceDraftId : null,
			body.platformName.trim(),
			body.backlinkUrl.trim(),
			body.targetUrl?.trim() || null,
			body.anchorText?.trim() || null,
			rel,
			placedAt,
			status,
			body.performanceNotes?.trim() || null,
			body.notes?.trim() || null,
			now,
			now,
		);

	return Response.json({ id: result.lastInsertRowid });
}
