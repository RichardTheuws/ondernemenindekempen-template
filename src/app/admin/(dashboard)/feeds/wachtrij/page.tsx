import { db } from "@/lib/db";
import { feedItems, feedSources } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { FeedQueueTable } from "./feed-queue-table";

export const metadata: Metadata = { title: "Feed wachtrij | Admin" };

export default function FeedWachtrijPage() {
	const pending = db.select().from(feedItems).where(eq(feedItems.status, "pending")).all();

	const sourceMap = new Map<number, string>();
	for (const item of pending) {
		if (!sourceMap.has(item.feedSourceId)) {
			const s = db
				.select({ name: feedSources.name })
				.from(feedSources)
				.where(eq(feedSources.id, item.feedSourceId))
				.get();
			sourceMap.set(item.feedSourceId, s?.name ?? "Onbekend");
		}
	}

	const items = pending.map((item) => ({
		id: item.id,
		title: item.title,
		description: item.description,
		targetType: item.targetType,
		externalUrl: item.externalUrl,
		eventStartDate: item.eventStartDate,
		eventLocation: item.eventLocation,
		sourceName: sourceMap.get(item.feedSourceId) ?? "Onbekend",
		sourceId: item.feedSourceId,
	}));

	return (
		<div>
			<h1 className="text-2xl font-bold text-gray-900">Feed wachtrij</h1>
			<p className="mt-1 text-sm text-gray-500">{items.length} items wachten op goedkeuring.</p>

			{items.length === 0 ? (
				<div className="mt-8 rounded-lg border border-gray-200 bg-white px-6 py-12 text-center">
					<p className="text-sm text-gray-500">Geen items in de wachtrij.</p>
				</div>
			) : (
				<div className="mt-6">
					<FeedQueueTable items={items} />
				</div>
			)}
		</div>
	);
}
