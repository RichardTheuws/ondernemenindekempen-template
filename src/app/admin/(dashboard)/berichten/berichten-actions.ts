"use server";

import { validateSession } from "@/lib/auth";
import { db, sqlite } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { sendEmail } from "@/lib/email/send";
import { wrapTemplate } from "@/lib/email/templates";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

function escapeHtml(str: string): string {
	return str
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

export async function markAsRead(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
}

export async function markAsUnread(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	db.update(messages).set({ readAt: null }).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
}

export async function deleteMessage(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	db.delete(messages).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
}

export async function archiveConversation(conversationId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != 0 AND read_at IS NULL",
		)
		.run(now, conversationId);

	revalidatePath("/admin/berichten");
}

export async function replyToMessage(
	messageId: number,
	replyBody: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	if (!replyBody.trim()) return { error: "Bericht mag niet leeg zijn" };
	if (replyBody.length > 5000) return { error: "Maximaal 5000 tekens" };

	const original = db.select().from(messages).where(eq(messages.id, messageId)).get();
	if (!original) return { error: "Bericht niet gevonden" };
	if (!original.senderEmail) return { error: "Geen e-mailadres beschikbaar" };

	const subject = original.subject
		? `Re: ${original.subject}`
		: "Reactie op je bericht — Ondernemen in de Kempen";

	// Mark original as read
	db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, messageId)).run();

	// Send email first, then record
	const bodyHtml = replyBody
		.trim()
		.split("\n")
		.map((line) =>
			line.trim() ? `<p style="margin: 0 0 8px; color: #374151;">${escapeHtml(line)}</p>` : "<br>",
		)
		.join("\n");

	const emailContent = `
<h2 style="margin: 0 0 16px; font-size: 18px; color: #111827;">Reactie op je bericht</h2>
${bodyHtml}
<p style="margin-top: 24px; color: #9CA3AF; font-size: 12px;">
  — Richard Theuws, Ondernemen in de Kempen
</p>`;

	const sent = await sendEmail(original.senderEmail, subject, wrapTemplate(emailContent));

	// Create outgoing message record with actual send status
	// senderEmail stores recipient for outgoing (for display purposes)
	db.insert(messages)
		.values({
			entityType: original.entityType,
			entityId: original.entityId,
			direction: "outgoing",
			subject,
			body: replyBody.trim(),
			emailSent: sent,
			senderEmail: original.senderEmail,
			createdBy: user.id,
		})
		.run();

	if (!sent) return { error: "Opgeslagen maar e-mail kon niet worden verzonden" };

	revalidatePath("/admin/berichten");
	return {};
}

export async function replyToReport(
	reportId: number,
	replyBody: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	if (!replyBody.trim()) return { error: "Bericht mag niet leeg zijn" };
	if (replyBody.length > 5000) return { error: "Maximaal 5000 tekens" };

	const report = sqlite.prepare("SELECT * FROM business_reports WHERE id = ?").get(reportId) as
		| { id: number; reporter_email: string | null; status: string }
		| undefined;
	if (!report) return { error: "Rapport niet gevonden" };
	if (!report.reporter_email) return { error: "Geen e-mailadres beschikbaar" };

	const subject = "Reactie op je melding — Ondernemen in de Kempen";

	const bodyHtml = replyBody
		.trim()
		.split("\n")
		.map((line) =>
			line.trim() ? `<p style="margin: 0 0 8px; color: #374151;">${escapeHtml(line)}</p>` : "<br>",
		)
		.join("\n");

	const emailContent = `
<h2 style="margin: 0 0 16px; font-size: 18px; color: #111827;">Reactie op je melding</h2>
<p style="margin: 0 0 12px; color: #374151;">Bedankt voor je melding. Hieronder onze reactie:</p>
${bodyHtml}
<p style="margin-top: 24px; color: #9CA3AF; font-size: 12px;">
  — Richard Theuws, Ondernemen in de Kempen
</p>`;

	const sent = await sendEmail(report.reporter_email, subject, wrapTemplate(emailContent));
	if (!sent) return { error: "E-mail kon niet worden verzonden" };

	// Auto-update status to in_progress if still open
	if (report.status === "open") {
		sqlite.prepare("UPDATE business_reports SET status = 'in_progress' WHERE id = ?").run(reportId);
	}

	revalidatePath("/admin/berichten");
	revalidatePath("/admin/rapporten");
	return {};
}
