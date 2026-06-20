"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { events, entityNews, feedItems, feedSources } from "@/lib/db/schema";
import { detectGemeente } from "@/lib/feeds/gemeente-detector";
import { notifyPublished } from "@/lib/publish";
import { generateSlug } from "@/lib/text-utils";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function approveFeedItem(feedItemId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const item = db.select().from(feedItems).where(eq(feedItems.id, feedItemId)).get();
	if (!item || item.status !== "pending") return { error: "Item niet gevonden of al verwerkt" };

	const source = db.select().from(feedSources).where(eq(feedSources.id, item.feedSourceId)).get();
	const rawData = item.rawData ? JSON.parse(item.rawData) : {};
	const gemeenteSlug =
		rawData.gemeenteSlug || detectGemeente(item.eventLocation || item.description || item.title);
	const slug = `${generateSlug(item.title)}-${Date.now()}`;

	let targetId: number;

	if (item.targetType === "event") {
		const result = db
			.insert(events)
			.values({
				entityType:
					(source?.entityType as "business" | "association" | "gemeente") ?? "association",
				entityId: source?.entityId ?? 0,
				title: item.title,
				slug,
				description: item.description || "",
				location: item.eventLocation,
				startDate: item.eventStartDate || new Date(),
				endDate: item.eventEndDate,
				imageUrl: item.imageUrl,
				status: "published",
				createdBy: user.id,
				isExternal: true,
				externalUrl: item.externalUrl,
				gemeenteSlug,
			})
			.run();
		targetId = Number(result.lastInsertRowid);
	} else {
		const result = db
			.insert(entityNews)
			.values({
				entityType:
					(source?.entityType as "business" | "association" | "gemeente") ?? "association",
				entityId: source?.entityId ?? 0,
				title: item.title,
				slug,
				content: item.content || item.description || "",
				imageUrl: item.imageUrl,
				publishedAt: item.publishedAt ?? new Date(),
				createdBy: user.id,
				status: "published",
				isExternal: true,
				externalUrl: item.externalUrl,
			})
			.run();
		targetId = Number(result.lastInsertRowid);
	}

	db.update(feedItems)
		.set({
			status: "approved",
			approvedBy: user.id,
			decidedAt: new Date(),
			targetId,
		})
		.where(eq(feedItems.id, feedItemId))
		.run();

	revalidatePath("/admin/feeds/wachtrij");
	revalidatePath("/evenementen");

	if (item.targetType === "news") {
		const publishedAt = item.publishedAt ?? new Date();
		void notifyPublished({ type: "nieuws", slug, publishedAt });
	}

	return {};
}

export async function rejectFeedItem(feedItemId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	db.update(feedItems)
		.set({
			status: "rejected",
			approvedBy: user.id,
			decidedAt: new Date(),
		})
		.where(eq(feedItems.id, feedItemId))
		.run();

	revalidatePath("/admin/feeds/wachtrij");
	return {};
}

export async function bulkRejectFeedItems(
	ids: number[],
): Promise<{ count: number; error?: string }> {
	const user = await validateSession();
	if (!user) return { count: 0, error: "Niet geautoriseerd" };
	if (ids.length === 0) return { count: 0 };

	for (const id of ids) {
		db.update(feedItems)
			.set({
				status: "rejected",
				approvedBy: user.id,
				decidedAt: new Date(),
			})
			.where(eq(feedItems.id, id))
			.run();
	}

	revalidatePath("/admin/feeds/wachtrij");
	return { count: ids.length };
}

export async function bulkApproveFeedItems(
	ids: number[],
): Promise<{ count: number; error?: string }> {
	const user = await validateSession();
	if (!user) return { count: 0, error: "Niet geautoriseerd" };
	if (ids.length === 0) return { count: 0 };

	let approved = 0;
	for (const id of ids) {
		const result = await approveFeedItem(id);
		if (!result.error) {
			approved++;
		}
	}

	revalidatePath("/admin/feeds/wachtrij");
	revalidatePath("/evenementen");
	return { count: approved };
}
