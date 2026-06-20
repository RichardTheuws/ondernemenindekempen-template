"use server";

import { db } from "@/lib/db";
import { claims, entityNews } from "@/lib/db/schema";
import { getEntityName } from "@/lib/entity-utils";
import { notifyPendingContent } from "@/lib/notifications";
import { validateProfileSession } from "@/lib/profile-auth";
import { generateSlug } from "@/lib/text-utils";
import { and, eq } from "drizzle-orm";
import { redirect } from "next/navigation";

interface FormState {
	success: boolean;
	error: string | null;
}

export async function createNews(_prev: FormState, formData: FormData): Promise<FormState> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));
	const title = (formData.get("title") as string)?.trim();
	const content = (formData.get("content") as string)?.trim();
	const imageUrl = (formData.get("imageUrl") as string)?.trim() || null;

	if (!entityType || !entityId) {
		return { success: false, error: "Selecteer een profiel." };
	}
	if (!title) {
		return { success: false, error: "Titel is verplicht." };
	}
	if (!content) {
		return { success: false, error: "Inhoud is verplicht." };
	}

	// Verify approved claim
	const claim = db
		.select()
		.from(claims)
		.where(
			and(
				eq(claims.claimantId, session.id),
				eq(claims.entityType, entityType as "business" | "association" | "gemeente"),
				eq(claims.entityId, entityId),
				eq(claims.status, "approved"),
			),
		)
		.get();

	if (!claim) {
		return {
			success: false,
			error: "Je hebt geen goedgekeurde claim voor dit profiel.",
		};
	}

	const baseSlug = generateSlug(title);
	const slug = `${baseSlug}-${Date.now()}`;

	const result = db
		.insert(entityNews)
		.values({
			entityType: entityType as "business" | "association" | "gemeente",
			entityId,
			title,
			slug,
			content,
			imageUrl,
			publishedAt: null,
			createdBy: session.id,
			status: "draft",
		})
		.run();

	const entityName = getEntityName(entityType, entityId);
	await notifyPendingContent({
		type: "news",
		id: Number(result.lastInsertRowid),
		title,
		entityName,
		userName: session.name,
	});

	redirect("/profiel");
}
