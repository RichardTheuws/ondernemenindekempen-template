"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { feedSources } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function toggleFeedStatus(id: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const source = db.select().from(feedSources).where(eq(feedSources.id, id)).get();
	if (!source) return { error: "Feed niet gevonden" };

	const newStatus = source.status === "active" ? "paused" : "active";
	db.update(feedSources)
		.set({ status: newStatus, updatedAt: new Date() })
		.where(eq(feedSources.id, id))
		.run();

	revalidatePath("/admin/feeds");
	return {};
}

export async function deleteFeedSource(id: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	db.delete(feedSources).where(eq(feedSources.id, id)).run();

	revalidatePath("/admin/feeds");
	return {};
}
