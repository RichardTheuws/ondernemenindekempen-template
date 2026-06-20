import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { getTransporter, isEmailConfigured } from "@/lib/email/transport";

interface DraftRow {
	id: number;
	campaign: string;
	slug: string;
	to_email: string;
	subject_rendered: string;
	body_rendered: string;
	status: string;
}

const OUTREACH_FROM =
	process.env.OUTREACH_EMAIL_FROM ?? "Richard Theuws <info@ondernemenindekempen.nl>";
const REPLY_TO = "info@ondernemenindekempen.nl";

async function pingTelegram(text: string): Promise<void> {
	const token = process.env.TELEGRAM_BOT_TOKEN;
	const chatId = process.env.TELEGRAM_CHAT_ID;
	if (!token || !chatId) return;
	try {
		await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ chat_id: chatId, text, parse_mode: "HTML" }),
		});
	} catch {
		// non-fatal
	}
}

export async function POST(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const { id: idParam } = await params;
	const id = Number(idParam);
	if (!Number.isFinite(id)) return new Response("Bad id", { status: 400 });

	if (!isEmailConfigured()) {
		return new Response("SMTP niet geconfigureerd (SMTP_HOST/USER/PASS missen)", {
			status: 500,
		});
	}

	const draft = sqlite
		.prepare(
			"SELECT id, campaign, slug, to_email, subject_rendered, body_rendered, status FROM outreach_drafts WHERE id = ?",
		)
		.get(id) as DraftRow | undefined;
	if (!draft) return new Response("Draft niet gevonden", { status: 404 });

	if (draft.status !== "approved") {
		return new Response(
			`Alleen 'approved' drafts kunnen verstuurd. Huidige status: ${draft.status}`,
			{ status: 400 },
		);
	}

	const transporter = getTransporter();
	if (!transporter) {
		return new Response("SMTP transporter niet beschikbaar", { status: 500 });
	}

	const now = Math.floor(Date.now() / 1000);

	try {
		const info = await transporter.sendMail({
			from: OUTREACH_FROM,
			to: draft.to_email,
			replyTo: REPLY_TO,
			subject: draft.subject_rendered,
			text: draft.body_rendered,
			headers: {
				"List-Unsubscribe": `<mailto:${REPLY_TO}?subject=unsubscribe-outreach>`,
			},
		});

		sqlite
			.prepare(
				"UPDATE outreach_drafts SET status = 'sent', sent_at = ?, updated_at = ? WHERE id = ?",
			)
			.run(now, now, id);

		await pingTelegram(
			`📧 Outreach verstuurd\nVereniging: <b>${draft.slug}</b>\nNaar: ${draft.to_email}\nCampagne: ${draft.campaign}`,
		);

		return Response.json({ ok: true, messageId: info.messageId });
	} catch (err) {
		const msg = err instanceof Error ? err.message : String(err);
		sqlite
			.prepare(
				"UPDATE outreach_drafts SET status = 'bounced', response_notes = ?, updated_at = ? WHERE id = ?",
			)
			.run(`SMTP-fout bij verzending: ${msg}`, now, id);

		await pingTelegram(`❌ Outreach FOUT\nVereniging: ${draft.slug}\nFout: ${msg.slice(0, 200)}`);

		return new Response(`Verzendfout: ${msg}`, { status: 500 });
	}
}
