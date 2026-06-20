import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const ALLOWED_METHODS = new Set(["form", "email", "api", "manual"]);
const ALLOWED_STATUSES = new Set(["todo", "submitted", "accepted", "rejected", "live", "dead"]);

interface Body {
	platformName?: string;
	platformUrl?: string;
	submissionUrl?: string;
	submissionMethod?: string;
	submittedData?: string;
	status?: string;
	submittedAt?: string;
	acceptedAt?: string;
	liveAt?: string;
	resultingBacklinkId?: string;
	notes?: string;
}

function toEpoch(input: string | undefined): number | null {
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

	const existing = sqlite.prepare("SELECT id FROM outreach_citations WHERE id = ?").get(id);
	if (!existing) return new Response("Niet gevonden", { status: 404 });

	const body = (await request.json()) as Body;
	if (!body.platformName?.trim()) {
		return new Response("Platform-naam is verplicht", { status: 400 });
	}

	const method =
		body.submissionMethod && ALLOWED_METHODS.has(body.submissionMethod)
			? body.submissionMethod
			: "form";
	const status = body.status && ALLOWED_STATUSES.has(body.status) ? body.status : "todo";
	const resultingBacklinkId = body.resultingBacklinkId ? Number(body.resultingBacklinkId) : null;
	const now = Math.floor(Date.now() / 1000);

	sqlite
		.prepare(
			`UPDATE outreach_citations SET
			   platform_name = ?, platform_url = ?, submission_url = ?, submission_method = ?,
			   submitted_data = ?, status = ?, submitted_at = ?, accepted_at = ?, live_at = ?,
			   resulting_backlink_id = ?, notes = ?, updated_at = ?
			 WHERE id = ?`,
		)
		.run(
			body.platformName.trim(),
			body.platformUrl?.trim() || null,
			body.submissionUrl?.trim() || null,
			method,
			body.submittedData?.trim() || null,
			status,
			toEpoch(body.submittedAt),
			toEpoch(body.acceptedAt),
			toEpoch(body.liveAt),
			Number.isFinite(resultingBacklinkId) ? resultingBacklinkId : null,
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

	sqlite.prepare("DELETE FROM outreach_citations WHERE id = ?").run(id);
	return Response.json({ ok: true });
}
