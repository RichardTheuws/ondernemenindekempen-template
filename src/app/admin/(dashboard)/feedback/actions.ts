"use server";

import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { sendEmail } from "@/lib/email/send";
import { wrapTemplate } from "@/lib/email/templates";
import { revalidatePath } from "next/cache";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

const TYPE_LABELS: Record<string, string> = {
	bug: "bug",
	suggestie: "suggestie",
	vraag: "vraag",
};

export async function updateFeedbackStatus(
	feedbackId: number,
	status: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const validStatuses = ["open", "in_behandeling", "afgehandeld"];
	if (!validStatuses.includes(status)) return { error: "Ongeldige status" };

	sqlite.prepare("UPDATE feedback SET status = ? WHERE id = ?").run(status, feedbackId);

	revalidatePath("/admin/feedback");
	return {};
}

export async function updateFeedbackNotes(
	feedbackId: number,
	notes: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	sqlite
		.prepare("UPDATE feedback SET admin_notes = ? WHERE id = ?")
		.run(notes.trim() || null, feedbackId);

	revalidatePath("/admin/feedback");
	return {};
}

export async function replyToFeedback(
	feedbackId: number,
	body: string,
	imageUrls: string[],
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	if (!body.trim()) return { error: "Bericht mag niet leeg zijn" };
	if (body.length > 5000) return { error: "Bericht mag maximaal 5000 tekens bevatten" };
	if (imageUrls.length > 4) return { error: "Maximaal 4 afbeeldingen toegestaan" };

	// Get feedback item
	const feedbackItem = sqlite.prepare("SELECT * FROM feedback WHERE id = ?").get(feedbackId) as
		| {
				id: number;
				type: string;
				description: string;
				reporter_email: string | null;
				status: string;
		  }
		| undefined;

	if (!feedbackItem) return { error: "Feedback niet gevonden" };
	if (!feedbackItem.reporter_email)
		return { error: "Geen e-mailadres opgegeven — beantwoorden is niet mogelijk" };

	const email = feedbackItem.reporter_email;
	const typeLabel = TYPE_LABELS[feedbackItem.type] ?? "feedback";
	const subject = `Re: Je ${typeLabel} — Ondernemen in de Kempen`;

	// Check if reporter has a profile
	const profileUser = sqlite
		.prepare("SELECT id, name FROM profile_users WHERE email = ?")
		.get(email) as { id: number; name: string } | undefined;

	const now = Math.floor(Date.now() / 1000);

	// Build message body with images as markdown
	let messageBody = body.trim();
	for (const url of imageUrls) {
		messageBody += `\n\n[Afbeelding](${url})`;
	}

	// Build email HTML
	const bodyHtml = body
		.trim()
		.split("\n")
		.map((line) =>
			line.trim() ? `<p style="margin: 0 0 8px; color: #374151;">${escapeHtml(line)}</p>` : "<br>",
		)
		.join("\n");

	const imagesHtml =
		imageUrls.length > 0
			? `<div style="margin-top: 16px;">${imageUrls
					.map(
						(url) =>
							`<img src="${SITE_URL}${url}" alt="Bijlage" style="max-width: 100%; border-radius: 6px; margin-bottom: 8px;" />`,
					)
					.join("\n")}</div>`
			: "";

	const recipientName = profileUser ? profileUser.name : "bezoeker";

	const inboxNote = profileUser
		? `<p style="margin-top: 16px; color: #6B7280; font-size: 13px;">Je kunt reageren via je <a href="${SITE_URL}/profiel/berichten" style="color: #0C7ABF;">inbox op ondernemenindekempen.nl</a>.</p>`
		: "";

	const emailContent = `
<h2 style="margin: 0 0 16px; font-size: 18px; color: #111827;">Reactie op je ${escapeHtml(typeLabel)}</h2>
<p style="margin: 0 0 12px; color: #374151;">Beste ${escapeHtml(recipientName)},</p>
${bodyHtml}
${imagesHtml}
${inboxNote}
<p style="margin-top: 24px; color: #9CA3AF; font-size: 12px;">
  — Richard Theuws, Ondernemen in de Kempen
</p>`;

	if (profileUser) {
		// Case A: user has a profile — find or create conversation + send email
		let conversation = sqlite
			.prepare(
				"SELECT id FROM conversations WHERE participant_one = ? AND participant_two = 0 AND is_admin_thread = 1",
			)
			.get(profileUser.id) as { id: number } | undefined;

		if (!conversation) {
			const result = sqlite
				.prepare(
					"INSERT INTO conversations (subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at) VALUES (?, ?, 0, 1, ?, 'active', ?)",
				)
				.run(subject, profileUser.id, now, now);
			conversation = { id: Number(result.lastInsertRowid) };
		} else {
			sqlite
				.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?")
				.run(now, conversation.id);
		}

		// Add message (sender_id 0 = admin)
		sqlite
			.prepare(
				"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, 0, ?, ?)",
			)
			.run(conversation.id, messageBody, now);
	}

	// Send email (both Case A and Case B)
	const emailHtml = wrapTemplate(emailContent);
	const sent = await sendEmail(email, subject, emailHtml);
	if (!sent) return { error: "Email kon niet worden verzonden. Controleer de SMTP-configuratie." };

	// Set status to afgehandeld
	sqlite.prepare("UPDATE feedback SET status = 'afgehandeld' WHERE id = ?").run(feedbackId);

	revalidatePath("/admin/feedback");
	return {};
}

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}
