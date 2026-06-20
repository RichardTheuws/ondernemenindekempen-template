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
	platformName: string;
	platformUrl?: string;
	editorName?: string;
	editorEmail?: string;
	submissionUrl?: string;
	articleTitle: string;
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

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const body = (await request.json()) as Body;
	if (!body.platformName?.trim()) {
		return new Response("Platform-naam is verplicht", { status: 400 });
	}
	if (!body.articleTitle?.trim()) {
		return new Response("Artikel-titel is verplicht", { status: 400 });
	}

	const status = body.status && ALLOWED_STATUSES.has(body.status) ? body.status : "idea";
	const now = Math.floor(Date.now() / 1000);

	const result = sqlite
		.prepare(
			`INSERT INTO outreach_gastposts
			 (platform_name, platform_url, editor_name, editor_email, submission_url,
			  article_title, article_excerpt, article_body, target_word_count, anchor_text_planned,
			  status, pitched_at, accepted_at, published_at, published_url,
			  resulting_backlink_id, notes, revisions_count, created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)`,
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
			now,
			now,
		);

	return Response.json({ id: result.lastInsertRowid });
}
