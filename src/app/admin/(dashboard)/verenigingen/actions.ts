"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { associations } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function bulkUpdateStatus(
	ids: number[],
	status: "active" | "archived",
): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen verenigingen geselecteerd", count: 0 };

	db.update(associations)
		.set({ status, updatedAt: new Date() })
		.where(inArray(associations.id, ids))
		.run();

	revalidatePath("/admin/verenigingen");
	revalidatePath("/ondernemersverenigingen");

	return { count: ids.length };
}

export async function bulkUpdateSection(
	ids: number[],
	section: string,
): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen verenigingen geselecteerd", count: 0 };

	const validSections = [
		"koepel",
		"lokaal-nl",
		"lokaal-be",
		"bni",
		"jong",
		"vrouwen",
		"service",
		"regionaal",
		"toerisme",
		"winkeliers",
	];
	if (!validSections.includes(section)) return { error: "Ongeldige sectie", count: 0 };

	db.update(associations)
		.set({ section: section as typeof associations.$inferSelect.section, updatedAt: new Date() })
		.where(inArray(associations.id, ids))
		.run();

	revalidatePath("/admin/verenigingen");
	revalidatePath("/ondernemersverenigingen");

	return { count: ids.length };
}

export async function bulkDelete(ids: number[]): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen verenigingen geselecteerd", count: 0 };

	db.delete(associations).where(inArray(associations.id, ids)).run();

	revalidatePath("/admin/verenigingen");
	revalidatePath("/ondernemersverenigingen");

	return { count: ids.length };
}
