"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { events, entityNews, messages } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/(^-|-$)+/g, "");
}

export async function archiveMessage(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
}

export async function convertToEvent(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	const msg = db.select().from(messages).where(eq(messages.id, messageId)).get();
	if (!msg) throw new Error("Bericht niet gevonden");

	const title = msg.subject || "Nieuw evenement";
	const slug = `${slugify(title)}-${Date.now().toString(36)}`;

	const result = db
		.insert(events)
		.values({
			entityType: msg.entityType,
			entityId: msg.entityId,
			title,
			slug,
			description: msg.body,
			startDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000), // Default: 1 week from now
			status: "draft",
			createdBy: user.id,
		})
		.returning({ id: events.id })
		.get();

	// Mark as read
	db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
	return { eventId: result.id };
}

export async function convertToNews(messageId: number) {
	const user = await validateSession();
	if (!user) throw new Error("Niet geautoriseerd");

	const msg = db.select().from(messages).where(eq(messages.id, messageId)).get();
	if (!msg) throw new Error("Bericht niet gevonden");

	const title = msg.subject || "Nieuw bericht";
	const slug = `${slugify(title)}-${Date.now().toString(36)}`;

	const result = db
		.insert(entityNews)
		.values({
			entityType: msg.entityType,
			entityId: msg.entityId,
			title,
			slug,
			content: msg.body,
			createdBy: user.id,
		})
		.returning({ id: entityNews.id })
		.get();

	// Mark as read
	db.update(messages).set({ readAt: new Date() }).where(eq(messages.id, messageId)).run();

	revalidatePath("/admin/berichten");
	return { newsId: result.id };
}
