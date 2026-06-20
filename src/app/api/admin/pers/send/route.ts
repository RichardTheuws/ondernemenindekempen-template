import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { recipientGreeting } from "@/lib/press/recipient";
import { redirect } from "next/navigation";

interface ContactRow {
	id: number;
	organization: string;
	contact_name: string | null;
	email: string;
	type: string;
}

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) return new Response("Unauthorized", { status: 401 });

	const formData = await request.formData();
	const releaseId = Number(formData.get("release_id"));
	const contactIds = formData.getAll("contact_ids").map(Number);

	if (!releaseId || contactIds.length === 0) {
		return new Response("Missing release_id or contact_ids", { status: 400 });
	}

	const release = sqlite.prepare("SELECT * FROM press_releases WHERE id = ?").get(releaseId) as
		| { id: number; title: string; subtitle: string | null; content: string }
		| undefined;

	if (!release) return new Response("Release not found", { status: 404 });

	const now = Math.floor(Date.now() / 1000);
	let _sentCount = 0;

	for (const contactId of contactIds) {
		const contact = sqlite
			.prepare("SELECT * FROM press_contacts WHERE id = ? AND email IS NOT NULL AND email != ''")
			.get(contactId) as ContactRow | undefined;

		if (!contact) continue;

		// Check if already sent to this contact
		const existing = sqlite
			.prepare("SELECT id FROM press_sends WHERE press_release_id = ? AND press_contact_id = ?")
			.get(releaseId, contactId);
		if (existing) continue;

		// Create send record
		sqlite
			.prepare(
				`INSERT INTO press_sends (press_release_id, press_contact_id, sent_at, status, created_at)
				 VALUES (?, ?, ?, 'sent', ?)`,
			)
			.run(releaseId, contactId, now, now);

		// Format content for email
		const paragraphs = release.content
			.split(/\n\n+/)
			.map(
				(p: string) =>
					`<p style="margin: 0 0 16px 0; line-height: 1.6;">${p.replace(/\n/g, "<br>")}</p>`,
			)
			.join("");

		const greeting = recipientGreeting(contact.type, contact.organization, contact.contact_name);

		const html = `
			<div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 640px; margin: 0 auto; color: #1f2937;">
				<p style="margin: 0 0 16px 0; line-height: 1.6;">${greeting}</p>
				<p style="margin: 0 0 16px 0; line-height: 1.6;">Hierbij sturen wij je het volgende persbericht:</p>
				<hr style="border: none; border-top: 2px solid #0C7ABF; margin: 24px 0;">
				<h1 style="font-size: 22px; font-weight: 700; color: #111827; margin: 0 0 8px 0;">${release.title}</h1>
				${release.subtitle ? `<p style="font-size: 16px; color: #6b7280; margin: 0 0 24px 0;">${release.subtitle}</p>` : ""}
				${paragraphs}
				<hr style="border: none; border-top: 1px solid #e5e7eb; margin: 24px 0;">
				<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;"><strong>Noot voor de redactie:</strong></p>
				<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;">Voor meer informatie, beeldmateriaal of een interview kun je contact opnemen met:</p>
				<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;">Richard Theuws — Ondernemen in de Kempen</p>
				<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;">E-mail: info@ondernemenindekempen.nl</p>
				<p style="margin: 0 0 4px 0; font-size: 13px; color: #6b7280;">Website: <a href="https://ondernemenindekempen.nl" style="color: #0C7ABF;">ondernemenindekempen.nl</a></p>
				<hr style="border: none; border-top: 1px solid #e5e7eb; margin: 16px 0;">
				<p style="margin: 0; font-size: 11px; color: #9ca3af; line-height: 1.5;">
					Transparantie: dit persbericht is samen met AI-hulp opgesteld en door Richard Theuws gecontroleerd.
					Meer over hoe wij AI gebruiken: <a href="https://ondernemenindekempen.nl/over-ai" style="color: #9ca3af;">ondernemenindekempen.nl/over-ai</a>.
				</p>
			</div>
		`;

		try {
			const sent = await sendEmail(contact.email, `Persbericht: ${release.title}`, html, {
				from: "Ondernemen in de Kempen <info@ondernemenindekempen.nl>",
			});
			if (sent) _sentCount++;
			else throw new Error("Send failed");
		} catch (_err) {
			// Mark as bounced if send fails
			sqlite
				.prepare(
					"UPDATE press_sends SET status = 'bounced' WHERE press_release_id = ? AND press_contact_id = ?",
				)
				.run(releaseId, contactId);
		}

		// Update last_contacted_at
		sqlite
			.prepare("UPDATE press_contacts SET last_contacted_at = ? WHERE id = ?")
			.run(now, contactId);
	}

	// Mark release as sent if this is the first send
	sqlite
		.prepare(
			"UPDATE press_releases SET status = 'sent', sent_at = ?, updated_at = ? WHERE id = ? AND status = 'draft'",
		)
		.run(now, now, releaseId);

	redirect(`/admin/pers/releases/${releaseId}`);
}
