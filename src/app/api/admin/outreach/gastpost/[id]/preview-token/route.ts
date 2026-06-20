import { randomBytes } from "node:crypto";
import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const PREVIEW_TTL_SECONDS = 30 * 24 * 60 * 60;

function generateToken(): string {
	return randomBytes(32).toString("base64url");
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	const existing = sqlite
		.prepare("SELECT id, article_body FROM outreach_gastposts WHERE id = ?")
		.get(id) as { id: number; article_body: string | null } | undefined;
	if (!existing) return new Response("Niet gevonden", { status: 404 });
	if (!existing.article_body?.trim()) {
		return new Response("Artikel-body is leeg — vul eerst de tekst in.", { status: 400 });
	}

	const now = Math.floor(Date.now() / 1000);
	const token = generateToken();
	const expiresAt = now + PREVIEW_TTL_SECONDS;

	sqlite
		.prepare(
			`UPDATE outreach_gastposts SET
			   preview_token = ?,
			   preview_token_created_at = ?,
			   preview_token_expires_at = ?,
			   preview_views_count = 0,
			   preview_last_viewed_at = NULL,
			   updated_at = ?
			 WHERE id = ?`,
		)
		.run(token, now, expiresAt, now, id);

	return Response.json({
		ok: true,
		token,
		expiresAt,
	});
}

export async function DELETE(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			`UPDATE outreach_gastposts SET
			   preview_token = NULL,
			   preview_token_created_at = NULL,
			   preview_token_expires_at = NULL,
			   preview_views_count = 0,
			   preview_last_viewed_at = NULL,
			   updated_at = ?
			 WHERE id = ?`,
		)
		.run(now, id);

	return Response.json({ ok: true });
}
