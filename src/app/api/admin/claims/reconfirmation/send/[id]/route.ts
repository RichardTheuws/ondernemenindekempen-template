import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { getTransporter, isEmailConfigured } from "@/lib/email/transport";

interface DraftRow {
	id: number;
	business_name: string;
	to_email: string;
	subject_rendered: string;
	body_rendered: string;
	status: string;
}

const FROM = process.env.OUTREACH_EMAIL_FROM ?? "Richard Theuws <info@ondernemenindekempen.nl>";
const REPLY_TO = "privacy@ondernemenindekempen.nl";

export async function POST(
	_request: Request,
	{ params }: { params: Promise<{ id: string }> },
): Promise<Response> {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	if (!isEmailConfigured()) {
		return new Response("SMTP niet geconfigureerd", { status: 500 });
	}

	const draft = sqlite
		.prepare(
			`SELECT id, business_name, to_email, subject_rendered, body_rendered, status
			 FROM claim_reconfirmation_drafts WHERE id = ?`,
		)
		.get(id) as DraftRow | undefined;
	if (!draft) return new Response("Draft niet gevonden", { status: 404 });
	if (draft.status !== "pending") {
		return new Response(
			`Alleen 'pending' drafts kunnen verstuurd worden. Status: ${draft.status}`,
			{
				status: 400,
			},
		);
	}

	const transporter = getTransporter();
	if (!transporter) return new Response("Email transport unavailable", { status: 500 });

	try {
		await transporter.sendMail({
			from: FROM,
			to: draft.to_email,
			replyTo: REPLY_TO,
			subject: draft.subject_rendered,
			text: draft.body_rendered,
		});
	} catch (e) {
		const reason = e instanceof Error ? e.message : String(e);
		sqlite
			.prepare(
				`UPDATE claim_reconfirmation_drafts SET status = 'bounced', bounce_reason = ? WHERE id = ?`,
			)
			.run(reason.slice(0, 500), id);
		return new Response(`Verzenden mislukt: ${reason}`, { status: 500 });
	}

	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(`UPDATE claim_reconfirmation_drafts SET status = 'sent', sent_at = ? WHERE id = ?`)
		.run(now, id);

	return new Response("OK", { status: 200 });
}
