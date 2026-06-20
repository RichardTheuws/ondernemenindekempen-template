"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { revalidatePath } from "next/cache";

export async function sendMessage(formData: FormData): Promise<undefined | { error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));
	const subject = (formData.get("subject") as string) || null;
	const body = formData.get("body") as string;
	const templateId = (formData.get("templateId") as string) || null;

	if (!body?.trim()) return { error: "Bericht mag niet leeg zijn" };

	db.insert(messages)
		.values({
			entityType: entityType as "business" | "association" | "gemeente",
			entityId,
			direction: "outgoing",
			subject,
			body: body.trim(),
			templateId,
			createdBy: user.id,
		})
		.run();

	revalidatePath(`/admin/berichten/${entityType}/${entityId}`);
	revalidatePath("/admin/berichten");
}
