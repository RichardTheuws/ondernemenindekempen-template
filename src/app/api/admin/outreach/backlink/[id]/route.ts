import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const ALLOWED_KINDS = new Set(["verenigingen", "gastpost", "citation", "press", "overig"]);
const ALLOWED_STATUSES = new Set(["pending", "live", "dead", "lost"]);
const ALLOWED_REL = new Set(["dofollow", "nofollow", "unknown"]);

interface Body {
	_action?: string;
	kind?: string;
	campaign?: string;
	sourceDraftId?: string;
	platformName?: string;
	backlinkUrl?: string;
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

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	const existing = sqlite.prepare("SELECT id FROM outreach_backlinks WHERE id = ?").get(id);
	if (!existing) return new Response("Niet gevonden", { status: 404 });

	const body = (await request.json()) as Body;
	const now = Math.floor(Date.now() / 1000);

	if (body._action === "verify-now") {
		sqlite
			.prepare("UPDATE outreach_backlinks SET verified_at = ?, updated_at = ? WHERE id = ?")
			.run(now, now, id);
		return Response.json({ ok: true });
	}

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

	sqlite
		.prepare(
			`UPDATE outreach_backlinks SET
			   kind = ?, campaign = ?, source_draft_id = ?, platform_name = ?, backlink_url = ?,
			   target_url = ?, anchor_text = ?, rel_attribute = ?, placed_at = ?, status = ?,
			   performance_notes = ?, notes = ?, updated_at = ?
			 WHERE id = ?`,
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
			id,
		);

	return Response.json({ ok: true });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	sqlite.prepare("DELETE FROM outreach_backlinks WHERE id = ?").run(id);
	return Response.json({ ok: true });
}
