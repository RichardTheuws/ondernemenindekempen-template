import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";

interface DraftRow {
	id: number;
	status: string;
}

type Action = "save" | "approve" | "skip" | "revert-to-draft" | "status";
type FinalStatus = "sent" | "bounced" | "responded" | "published";

const FINAL_STATUSES = new Set<string>(["sent", "bounced", "responded", "published"]);

function isFinalStatus(s: string): s is FinalStatus {
	return FINAL_STATUSES.has(s);
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	const draft = sqlite.prepare("SELECT id, status FROM outreach_drafts WHERE id = ?").get(id) as
		| DraftRow
		| undefined;
	if (!draft) return new Response("Niet gevonden", { status: 404 });

	const body = (await request.json()) as {
		action: Action;
		subject?: string;
		body?: string;
		toEmail?: string;
		status?: string;
		responseNotes?: string;
		publishedUrl?: string;
	};

	const now = Math.floor(Date.now() / 1000);

	switch (body.action) {
		case "save": {
			if (draft.status !== "draft") {
				return new Response(
					"Alleen drafts in status 'concept' kunnen bewerkt worden. Zet eerst terug naar concept.",
					{ status: 400 },
				);
			}
			if (!body.subject || !body.body || !body.toEmail) {
				return new Response("Onderwerp, mail-tekst en to-email zijn verplicht", { status: 400 });
			}
			sqlite
				.prepare(
					"UPDATE outreach_drafts SET subject_rendered = ?, body_rendered = ?, to_email = ?, updated_at = ? WHERE id = ?",
				)
				.run(body.subject, body.body, body.toEmail, now, id);
			return Response.json({ ok: true });
		}

		case "approve": {
			if (draft.status !== "draft") {
				return new Response("Alleen drafts in status 'concept' kunnen goedgekeurd worden.", {
					status: 400,
				});
			}
			if (!body.subject || !body.body || !body.toEmail) {
				return new Response("Onderwerp, mail-tekst en to-email zijn verplicht", { status: 400 });
			}
			sqlite
				.prepare(
					"UPDATE outreach_drafts SET subject_rendered = ?, body_rendered = ?, to_email = ?, status = 'approved', approved_at = ?, updated_at = ? WHERE id = ?",
				)
				.run(body.subject, body.body, body.toEmail, now, now, id);
			return Response.json({ ok: true });
		}

		case "skip": {
			if (isFinalStatus(draft.status)) {
				return new Response(
					"Kan een al-verzonden draft niet overslaan. Markeer status anders bij.",
					{ status: 400 },
				);
			}
			sqlite
				.prepare("UPDATE outreach_drafts SET status = 'skipped', updated_at = ? WHERE id = ?")
				.run(now, id);
			return Response.json({ ok: true });
		}

		case "revert-to-draft": {
			// Approved en skipped mogen terug. Verzonden statuses niet — geen herverzending.
			if (draft.status !== "approved" && draft.status !== "skipped") {
				return new Response("Alleen 'approved' of 'skipped' drafts kunnen terug naar concept", {
					status: 400,
				});
			}
			sqlite
				.prepare(
					"UPDATE outreach_drafts SET status = 'draft', approved_at = NULL, updated_at = ? WHERE id = ?",
				)
				.run(now, id);
			return Response.json({ ok: true });
		}

		case "status": {
			if (!body.status || !isFinalStatus(body.status)) {
				return new Response("Geldige status vereist (sent/bounced/responded/published)", {
					status: 400,
				});
			}
			if (!isFinalStatus(draft.status)) {
				return new Response(
					"Status-update alleen na verzending (status moet sent/bounced/responded/published zijn)",
					{ status: 400 },
				);
			}
			sqlite
				.prepare(
					"UPDATE outreach_drafts SET status = ?, response_notes = ?, published_url = ?, updated_at = ? WHERE id = ?",
				)
				.run(body.status, body.responseNotes || null, body.publishedUrl || null, now, id);
			return Response.json({ ok: true });
		}

		default:
			return new Response("Onbekende actie", { status: 400 });
	}
}
