"use server";

import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { processNewsletterBatch, queueNewsletter, sendEmail } from "@/lib/email";
import { wrapTemplate } from "@/lib/email/templates";
import { buildWeeklyDigest } from "@/lib/email/weekly-digest";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createCampaign(
	formData: FormData,
): Promise<{ id: number } | { error: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const subject = (formData.get("subject") as string)?.trim();
	const bodyHtml = (formData.get("bodyHtml") as string)?.trim();

	if (!subject || !bodyHtml) return { error: "Onderwerp en inhoud zijn verplicht" };

	const now = Math.floor(Date.now() / 1000);
	const result = sqlite
		.prepare(
			"INSERT INTO newsletter_campaigns (subject, body_html, status, created_by, created_at, updated_at) VALUES (?, ?, 'draft', ?, ?, ?)",
		)
		.run(subject, bodyHtml, user.id, now, now);

	revalidatePath("/admin/nieuwsbrief");
	return { id: Number(result.lastInsertRowid) };
}

/**
 * Genereert een wekelijks nieuwsbrief-concept uit live data (events + nieuwe
 * bedrijven + artikelen) en slaat het op als draft. Redirect naar de review-pagina
 * zodat de PO het concept kan nalopen, bewerken en pas dan verzenden (PRD F5).
 */
export async function generateWeeklyDraft(): Promise<void> {
	const user = await validateSession();
	if (!user) redirect("/admin/login");

	const digest = buildWeeklyDigest();
	const now = Math.floor(Date.now() / 1000);
	const result = sqlite
		.prepare(
			"INSERT INTO newsletter_campaigns (subject, body_html, status, created_by, created_at, updated_at) VALUES (?, ?, 'draft', ?, ?, ?)",
		)
		.run(digest.subject, digest.bodyHtml, user.id, now, now);

	revalidatePath("/admin/nieuwsbrief");
	redirect(`/admin/nieuwsbrief/${Number(result.lastInsertRowid)}`);
}

export async function updateCampaign(id: number, formData: FormData): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const subject = (formData.get("subject") as string)?.trim();
	const bodyHtml = (formData.get("bodyHtml") as string)?.trim();

	if (!subject || !bodyHtml) return { error: "Onderwerp en inhoud zijn verplicht" };

	sqlite
		.prepare(
			"UPDATE newsletter_campaigns SET subject = ?, body_html = ?, updated_at = unixepoch() WHERE id = ? AND status = 'draft'",
		)
		.run(subject, bodyHtml, id);

	revalidatePath("/admin/nieuwsbrief");
	revalidatePath(`/admin/nieuwsbrief/${id}`);
	return {};
}

export async function sendTestEmail(
	campaignId: number,
): Promise<{ success: boolean; error?: string }> {
	const user = await validateSession();
	if (!user) return { success: false, error: "Niet geautoriseerd" };

	const campaign = sqlite
		.prepare("SELECT subject, body_html FROM newsletter_campaigns WHERE id = ?")
		.get(campaignId) as { subject: string; body_html: string } | undefined;

	if (!campaign) return { success: false, error: "Campagne niet gevonden" };

	const testEmail = process.env.CONTACT_EMAIL;
	if (!testEmail)
		return { success: false, error: "CONTACT_EMAIL omgevingsvariabele is niet ingesteld" };
	const html = wrapTemplate(campaign.body_html);

	const sent = await sendEmail(testEmail, `[TEST] ${campaign.subject}`, html);
	if (!sent)
		return {
			success: false,
			error: "Test e-mail kon niet worden verstuurd. Controleer SMTP configuratie.",
		};

	return { success: true };
}

export async function sendCampaign(
	campaignId: number,
): Promise<{ recipientCount: number; totalSent: number } | { error: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const campaign = sqlite
		.prepare("SELECT status FROM newsletter_campaigns WHERE id = ?")
		.get(campaignId) as { status: string } | undefined;

	if (!campaign) return { error: "Campagne niet gevonden" };
	if (campaign.status !== "draft") return { error: "Campagne is al verstuurd of wordt verstuurd" };

	const recipientCount = queueNewsletter(campaignId);

	const MAX_ITERATIONS = 1000;
	const TIMEOUT_MS = 5 * 60 * 1000;
	const startTime = Date.now();

	let totalSent = 0;
	let hasMore = true;
	let iterations = 0;
	while (hasMore) {
		if (iterations >= MAX_ITERATIONS) {
			console.warn(
				`[NEWSLETTER] Loop guard: max ${MAX_ITERATIONS} iteraties bereikt voor campagne ${campaignId}`,
			);
			break;
		}
		if (Date.now() - startTime > TIMEOUT_MS) {
			console.warn(
				`[NEWSLETTER] Loop guard: 5 minuten timeout bereikt voor campagne ${campaignId}`,
			);
			break;
		}
		const batchSent = await processNewsletterBatch(campaignId, 10);
		totalSent += batchSent;
		hasMore = batchSent > 0;
		iterations++;
	}

	revalidatePath("/admin/nieuwsbrief");
	revalidatePath(`/admin/nieuwsbrief/${campaignId}`);

	return { recipientCount, totalSent };
}

export async function deleteCampaign(campaignId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	sqlite.prepare("DELETE FROM newsletter_sends WHERE campaign_id = ?").run(campaignId);
	sqlite.prepare("DELETE FROM newsletter_campaigns WHERE id = ?").run(campaignId);

	revalidatePath("/admin/nieuwsbrief");
	return {};
}
