import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

const ALLOWED_METHODS = new Set(["form", "email", "api", "manual"]);
const ALLOWED_STATUSES = new Set(["todo", "submitted", "accepted", "rejected", "live", "dead"]);

interface Body {
	platformName: string;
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

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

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

	const result = sqlite
		.prepare(
			`INSERT INTO outreach_citations
			 (platform_name, platform_url, submission_url, submission_method, submitted_data,
			  status, submitted_at, accepted_at, live_at, resulting_backlink_id, notes,
			  created_at, updated_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
			now,
		);

	return Response.json({ id: result.lastInsertRowid });
}
