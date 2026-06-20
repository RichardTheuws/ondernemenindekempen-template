import { db, sqlite } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { and, eq, isNotNull } from "drizzle-orm";
import { sendEmail } from "./send";
import { wrapTemplate } from "./templates";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * Queue a newsletter for sending: creates newsletter_sends rows for all active subscribers.
 */
export function queueNewsletter(campaignId: number): number {
	// Only subscribers who completed the double opt-in confirmation receive newsletters.
	// AVG art. 5 lid 1 sub a: geen bericht zonder aantoonbare toestemming.
	const activeSubscribers = db
		.select({ id: subscribers.id })
		.from(subscribers)
		.where(and(eq(subscribers.status, "active"), isNotNull(subscribers.confirmedAt)))
		.all();

	const insert = sqlite.prepare(
		"INSERT INTO newsletter_sends (campaign_id, subscriber_id, status) VALUES (?, ?, 'pending')",
	);

	const tx = sqlite.transaction(() => {
		for (const sub of activeSubscribers) {
			insert.run(campaignId, sub.id);
		}
		sqlite
			.prepare(
				"UPDATE newsletter_campaigns SET status = 'sending', total_recipients = ?, started_at = unixepoch() WHERE id = ?",
			)
			.run(activeSubscribers.length, campaignId);
	});

	tx();
	return activeSubscribers.length;
}

/**
 * Process a batch of pending sends for a campaign.
 * Returns number of emails sent in this batch.
 */
export async function processNewsletterBatch(campaignId: number, batchSize = 10): Promise<number> {
	const pending = sqlite
		.prepare(
			`SELECT ns.id as send_id, s.email, s.token
			 FROM newsletter_sends ns
			 JOIN subscribers s ON s.id = ns.subscriber_id
			 WHERE ns.campaign_id = ? AND ns.status = 'pending'
			 LIMIT ?`,
		)
		.all(campaignId, batchSize) as Array<{
		send_id: number;
		email: string;
		token: string;
	}>;

	if (pending.length === 0) {
		// Mark campaign as completed
		const stats = sqlite
			.prepare(
				`SELECT
					SUM(CASE WHEN status = 'sent' THEN 1 ELSE 0 END) as sent,
					SUM(CASE WHEN status = 'failed' THEN 1 ELSE 0 END) as failed
				 FROM newsletter_sends WHERE campaign_id = ?`,
			)
			.get(campaignId) as { sent: number; failed: number };

		sqlite
			.prepare(
				"UPDATE newsletter_campaigns SET status = 'sent', sent_count = ?, failed_count = ?, completed_at = unixepoch() WHERE id = ?",
			)
			.run(stats.sent, stats.failed, campaignId);

		return 0;
	}

	const campaign = sqlite
		.prepare("SELECT subject, body_html FROM newsletter_campaigns WHERE id = ?")
		.get(campaignId) as { subject: string; body_html: string } | undefined;

	if (!campaign) return 0;

	let sentCount = 0;
	for (const send of pending) {
		const unsubscribeUrl = `${SITE_URL}/nieuwsbrief/afmelden?token=${send.token}`;
		const html = wrapTemplate(campaign.body_html, { unsubscribeToken: send.token });

		const success = await sendEmail(send.email, campaign.subject, html, {
			listUnsubscribe: unsubscribeUrl,
		});

		sqlite
			.prepare(
				`UPDATE newsletter_sends SET status = ?, sent_at = ${success ? "unixepoch()" : "NULL"}, error = ? WHERE id = ?`,
			)
			.run(success ? "sent" : "failed", success ? null : "Send failed", send.send_id);

		if (success) sentCount++;

		// Update campaign counters
		sqlite
			.prepare(
				`UPDATE newsletter_campaigns SET
					sent_count = (SELECT COUNT(*) FROM newsletter_sends WHERE campaign_id = ? AND status = 'sent'),
					failed_count = (SELECT COUNT(*) FROM newsletter_sends WHERE campaign_id = ? AND status = 'failed')
				 WHERE id = ?`,
			)
			.run(campaignId, campaignId, campaignId);
	}

	return sentCount;
}
