"use server";

import { validateSession } from "@/lib/auth";
import { db, sqlite } from "@/lib/db";
import {
	associations,
	businessCategories,
	businessTags,
	businesses,
	gemeenten,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function updateReportStatus(
	reportId: number,
	status: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const validStatuses = ["open", "in_progress", "resolved", "dismissed"];
	if (!validStatuses.includes(status)) {
		return { error: "Ongeldige status" };
	}

	const now = Math.floor(Date.now() / 1000);
	const resolvedAt = status === "resolved" || status === "dismissed" ? now : null;

	sqlite
		.prepare("UPDATE business_reports SET status = ?, resolved_at = ? WHERE id = ?")
		.run(status, resolvedAt, reportId);

	revalidatePath("/admin/rapporten");
	return {};
}

export async function updateReportNotes(
	reportId: number,
	notes: string,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	sqlite
		.prepare("UPDATE business_reports SET admin_notes = ? WHERE id = ?")
		.run(notes.trim() || null, reportId);

	revalidatePath("/admin/rapporten");
	return {};
}

export async function setEntityDraft(
	entityType: string,
	entityId: number,
	reportId: number,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const validTypes = ["business", "association", "gemeente"];
	if (!validTypes.includes(entityType)) return { error: "Ongeldig entiteitstype" };

	// Set entity to archived (= hidden from public view)
	if (entityType === "business") {
		db.update(businesses)
			.set({ status: "archived", updatedAt: new Date() })
			.where(eq(businesses.id, entityId))
			.run();
		revalidatePath("/bedrijvengids");
	} else if (entityType === "association") {
		db.update(associations)
			.set({ status: "archived", updatedAt: new Date() })
			.where(eq(associations.id, entityId))
			.run();
		revalidatePath("/ondernemersverenigingen");
	} else if (entityType === "gemeente") {
		db.update(gemeenten)
			.set({ status: "archived", updatedAt: new Date() })
			.where(eq(gemeenten.id, entityId))
			.run();
		revalidatePath("/regio");
	}

	// Mark report as resolved
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare("UPDATE business_reports SET status = 'resolved', resolved_at = ? WHERE id = ?")
		.run(now, reportId);

	revalidatePath("/admin/rapporten");
	return {};
}

export async function deleteEntity(
	entityType: string,
	entityId: number,
	reportId: number,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const validTypes = ["business", "association", "gemeente"];
	if (!validTypes.includes(entityType)) return { error: "Ongeldig entiteitstype" };

	if (entityType === "business") {
		// Delete related rows first
		db.delete(businessCategories).where(eq(businessCategories.businessId, entityId)).run();
		db.delete(businessTags).where(eq(businessTags.businessId, entityId)).run();
		db.delete(businesses).where(eq(businesses.id, entityId)).run();

		// Rebuild FTS index
		try {
			const { rebuildFts } = await import("@/lib/db/search");
			rebuildFts();
		} catch {
			// FTS table might not exist
		}

		revalidatePath("/admin/bedrijven");
		revalidatePath("/bedrijvengids");
	} else if (entityType === "association") {
		db.delete(associations).where(eq(associations.id, entityId)).run();
		revalidatePath("/admin/verenigingen");
		revalidatePath("/ondernemersverenigingen");
	} else if (entityType === "gemeente") {
		db.delete(gemeenten).where(eq(gemeenten.id, entityId)).run();
		revalidatePath("/admin/gemeenten-beheer");
		revalidatePath("/regio");
	}

	// Mark report as resolved
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare("UPDATE business_reports SET status = 'resolved', resolved_at = ? WHERE id = ?")
		.run(now, reportId);

	revalidatePath("/admin/rapporten");
	return {};
}
