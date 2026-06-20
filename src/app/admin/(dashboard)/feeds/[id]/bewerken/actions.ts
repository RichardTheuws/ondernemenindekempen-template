"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { feedSources } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

interface FormState {
	success: boolean;
	error: string | null;
}

export async function updateFeedSource(
	id: number,
	_prev: FormState,
	formData: FormData,
): Promise<FormState> {
	const user = await validateSession();
	if (!user) return { success: false, error: "Niet geautoriseerd" };

	const name = (formData.get("name") as string)?.trim();
	const url = (formData.get("url") as string)?.trim();
	const feedType = formData.get("feedType") as string;
	const entityType = (formData.get("entityType") as string) || null;
	const entityId = formData.get("entityId") ? Number(formData.get("entityId")) : null;
	const fetchInterval = Number(formData.get("fetchInterval")) || 360;
	const targetType = (formData.get("targetType") as string) || null;
	const filterKeywords = (formData.get("filterKeywords") as string)?.trim() || null;

	if (!name) return { success: false, error: "Naam is verplicht." };
	if (!url) return { success: false, error: "URL is verplicht." };
	if (!feedType || !["rss", "atom", "ical", "scraper"].includes(feedType)) {
		return { success: false, error: "Kies een geldig feed type." };
	}

	try {
		new URL(url);
	} catch {
		return { success: false, error: "Ongeldige URL." };
	}

	db.update(feedSources)
		.set({
			name,
			url,
			feedType: feedType as "rss" | "atom" | "ical" | "scraper",
			entityType: entityType as "business" | "association" | "gemeente" | null,
			entityId,
			fetchIntervalMinutes: fetchInterval,
			targetType: targetType as "event" | "news" | null,
			filterKeywords,
			updatedAt: new Date(),
		})
		.where(eq(feedSources.id, id))
		.run();

	revalidatePath("/admin/feeds");
	redirect("/admin/feeds");
}
