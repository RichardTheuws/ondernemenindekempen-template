import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const ALLOWED_STATUSES = new Set([
	"idea",
	"drafting",
	"ready",
	"pitched",
	"accepted",
	"revisions",
	"published",
	"rejected",
]);

interface Body {
	platformName?: string;
	platformUrl?: string;
	editorName?: string;
	editorEmail?: string;
	submissionUrl?: string;
	articleTitle?: string;
	articleExcerpt?: string;
	articleBody?: string;
	targetWordCount?: string;
	anchorTextPlanned?: string;
	status?: string;
	pitchedAt?: string;
	acceptedAt?: string;
	publishedAt?: string;
	publishedUrl?: string;
	resultingBacklinkId?: string;
	notes?: string;
}

interface ExistingRow {
	id: number;
	status: string;
	revisions_count: number;
}

function toEpoch(input: string | undefined): number | null {
	if (!input) return null;
	const ms = Date.parse(input);
	if (Number.isNaN(ms)) return null;
	return Math.floor(ms / 1000);
}

function toInt(input: string | undefined): number | null {
	if (!input) return null;
	const n = Number(input);
	return Number.isFinite(n) ? n : null;
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	const existing = sqlite
		.prepare("SELECT id, status, revisions_count FROM outreach_gastposts WHERE id = ?")
		.get(id) as ExistingRow | undefined;
	if (!existing) return new Response("Niet gevonden", { status: 404 });

	const body = (await request.json()) as Body;
	if (!body.platformName?.trim()) {
		return new Response("Platform-naam is verplicht", { status: 400 });
	}
	if (!body.articleTitle?.trim()) {
		return new Response("Artikel-titel is verplicht", { status: 400 });
	}

	const status = body.status && ALLOWED_STATUSES.has(body.status) ? body.status : existing.status;

	// Auto-increment revisions_count when transitioning INTO 'revisions' status
	// from a different status (signals one revision round has started).
	let revisionsCount = existing.revisions_count;
	if (status === "revisions" && existing.status !== "revisions") {
		revisionsCount = existing.revisions_count + 1;
	}

	const now = Math.floor(Date.now() / 1000);

	sqlite
		.prepare(
			`UPDATE outreach_gastposts SET
			   platform_name = ?, platform_url = ?, editor_name = ?, editor_email = ?,
			   submission_url = ?, article_title = ?, article_excerpt = ?, article_body = ?,
			   target_word_count = ?, anchor_text_planned = ?, status = ?,
			   pitched_at = ?, accepted_at = ?, published_at = ?, published_url = ?,
			   resulting_backlink_id = ?, notes = ?, revisions_count = ?, updated_at = ?
			 WHERE id = ?`,
		)
		.run(
			body.platformName.trim(),
			body.platformUrl?.trim() || null,
			body.editorName?.trim() || null,
			body.editorEmail?.trim() || null,
			body.submissionUrl?.trim() || null,
			body.articleTitle.trim(),
			body.articleExcerpt?.trim() || null,
			body.articleBody?.trim() || null,
			toInt(body.targetWordCount),
			body.anchorTextPlanned?.trim() || null,
			status,
			toEpoch(body.pitchedAt),
			toEpoch(body.acceptedAt),
			toEpoch(body.publishedAt),
			body.publishedUrl?.trim() || null,
			toInt(body.resultingBacklinkId),
			body.notes?.trim() || null,
			revisionsCount,
			now,
			id,
		);

	return Response.json({ ok: true, revisionsCount });
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	sqlite.prepare("DELETE FROM outreach_gastposts WHERE id = ?").run(id);
	return Response.json({ ok: true });
}
