import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { getTransporter, isEmailConfigured } from "@/lib/email/transport";

interface DraftRow {
	id: number;
	business_name: string;
	to_email: string;
	subject_rendered: string;
	body_rendered: string;
}

const FROM = process.env.OUTREACH_EMAIL_FROM ?? "Richard Theuws <info@ondernemenindekempen.nl>";
const REPLY_TO = "privacy@ondernemenindekempen.nl";

// Verstuur alle 'pending' drafts in batches met een korte sleep tussen mails
// om SES-rate-limits te respecteren. SES Sandbox: 1 mail/s, Production: 14 mail/s.
const BATCH_DELAY_MS = 250;

export async function POST(): Promise<Response> {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	if (!isEmailConfigured()) {
		return new Response("SMTP niet geconfigureerd", { status: 500 });
	}

	const drafts = sqlite
		.prepare(
			`SELECT id, business_name, to_email, subject_rendered, body_rendered
			 FROM claim_reconfirmation_drafts WHERE status = 'pending' ORDER BY id`,
		)
		.all() as DraftRow[];

	if (drafts.length === 0) {
		return Response.json({ sent: 0, bounced: 0, message: "Geen pending drafts." });
	}

	const transporter = getTransporter();
	if (!transporter) return new Response("Email transport unavailable", { status: 500 });

	const markSent = sqlite.prepare(
		`UPDATE claim_reconfirmation_drafts SET status = 'sent', sent_at = ? WHERE id = ?`,
	);
	const markBounced = sqlite.prepare(
		`UPDATE claim_reconfirmation_drafts SET status = 'bounced', bounce_reason = ? WHERE id = ?`,
	);

	let sent = 0;
	let bounced = 0;
	const bounceMessages: string[] = [];

	for (const d of drafts) {
		try {
			await transporter.sendMail({
				from: FROM,
				to: d.to_email,
				replyTo: REPLY_TO,
				subject: d.subject_rendered,
				text: d.body_rendered,
			});
			markSent.run(Math.floor(Date.now() / 1000), d.id);
			sent++;
		} catch (e) {
			const reason = e instanceof Error ? e.message : String(e);
			markBounced.run(reason.slice(0, 500), d.id);
			bounceMessages.push(`#${d.id} (${d.to_email}): ${reason}`);
			bounced++;
		}
		await new Promise((r) => setTimeout(r, BATCH_DELAY_MS));
	}

	return Response.json({
		sent,
		bounced,
		bounceMessages: bounceMessages.slice(0, 10),
		message: `${sent} verzonden, ${bounced} bounced.`,
	});
}
