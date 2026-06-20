import { sqlite } from "@/lib/db";
import { fetchAllFeeds } from "@/lib/feeds/fetcher";
import { notifyDailySummary, notifySocialMediaReminder } from "@/lib/notifications";
import { NextResponse } from "next/server";

/**
 * Delete external content older than 30 days.
 * - feed_items: by published_at
 * - entity_news: external only, by created_at
 * - events: external only, 30 days after end_date (or start_date)
 */
function cleanupExternalContent(): {
	feedItems: number;
	news: number;
	events: number;
} {
	const thirtyDaysAgo = Math.floor(Date.now() / 1000) - 30 * 86400;

	const feedResult = sqlite
		.prepare("DELETE FROM feed_items WHERE published_at < ?")
		.run(thirtyDaysAgo);

	const newsResult = sqlite
		.prepare("DELETE FROM entity_news WHERE is_external = 1 AND created_at < ?")
		.run(thirtyDaysAgo);

	const eventsResult = sqlite
		.prepare("DELETE FROM events WHERE is_external = 1 AND COALESCE(end_date, start_date) < ?")
		.run(thirtyDaysAgo);

	return {
		feedItems: feedResult.changes,
		news: newsResult.changes,
		events: eventsResult.changes,
	};
}

export async function GET(request: Request) {
	const secret = request.headers.get("x-cron-secret");
	if (!secret || secret !== process.env.CRON_SECRET) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const results = await fetchAllFeeds();

	// Clean up external content older than 30 days
	const cleanup = cleanupExternalContent();

	// Send daily summary and social media reminder if this is the morning cron run
	const hour = new Date().getHours();
	if (hour >= 7 && hour <= 9) {
		await notifyDailySummary().catch(() => {});
		await notifySocialMediaReminder().catch(() => {});
	}

	const totalNew = results.reduce((sum, r) => sum + r.newItems, 0);
	const errors = results.filter((r) => r.error);

	return NextResponse.json({
		fetched: results.length,
		newItems: totalNew,
		errors: errors.length,
		cleanup,
		details: results,
	});
}

export async function POST(request: Request) {
	return GET(request);
}
