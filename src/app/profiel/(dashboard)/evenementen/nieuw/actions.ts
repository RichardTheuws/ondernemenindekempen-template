"use server";

import { db } from "@/lib/db";
import { events, claims } from "@/lib/db/schema";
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

export async function createEvent(_prev: FormState, formData: FormData): Promise<FormState> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));
	const title = (formData.get("title") as string)?.trim();
	const description = (formData.get("description") as string)?.trim();
	const location = (formData.get("location") as string)?.trim() || null;
	const startDateStr = formData.get("startDate") as string;
	const endDateStr = (formData.get("endDate") as string) || null;
	const websiteUrl = (formData.get("websiteUrl") as string)?.trim() || null;
	const eventType = (formData.get("eventType") as string) || "overig";
	const costType = (formData.get("costType") as string) || "unknown";
	const costDescription = (formData.get("costDescription") as string)?.trim() || null;
	const gemeenteSlug = (formData.get("gemeenteSlug") as string) || null;

	if (!entityType || !entityId) {
		return { success: false, error: "Selecteer een profiel." };
	}
	if (!title) {
		return { success: false, error: "Titel is verplicht." };
	}
	if (!description) {
		return { success: false, error: "Beschrijving is verplicht." };
	}
	if (!startDateStr) {
		return { success: false, error: "Startdatum is verplicht." };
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

	const startDate = new Date(startDateStr);
	const endDate = endDateStr ? new Date(endDateStr) : null;

	if (Number.isNaN(startDate.getTime())) {
		return { success: false, error: "Ongeldige startdatum." };
	}

	if (endDate && !Number.isNaN(endDate.getTime()) && endDate < startDate) {
		return { success: false, error: "Einddatum moet na de startdatum liggen." };
	}

	const baseSlug = generateSlug(title);
	const slug = `${baseSlug}-${Date.now()}`;

	const result = db
		.insert(events)
		.values({
			entityType: entityType as "business" | "association" | "gemeente",
			entityId,
			title,
			slug,
			description,
			location,
			startDate,
			endDate,
			websiteUrl,
			status: "draft",
			createdBy: session.id,
			eventType: eventType as "netwerkborrel" | "workshop" | "lezing" | "markt" | "overig",
			costType: costType as "free" | "paid" | "unknown",
			costDescription,
			gemeenteSlug,
		})
		.run();

	const entityName = getEntityName(entityType, entityId);
	await notifyPendingContent({
		type: "event",
		id: Number(result.lastInsertRowid),
		title,
		entityName,
		userName: session.name,
	});

	redirect("/profiel");
}
