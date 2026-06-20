"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { gemeenten } from "@/lib/db/schema";
import { inArray } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function bulkUpdateStatus(
	ids: number[],
	status: "active" | "archived",
): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen gemeenten geselecteerd", count: 0 };

	db.update(gemeenten)
		.set({ status, updatedAt: new Date() })
		.where(inArray(gemeenten.id, ids))
		.run();

	revalidatePath("/admin/gemeenten-beheer");
	revalidatePath("/gemeenten");

	return { count: ids.length };
}

export async function bulkDelete(ids: number[]): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen gemeenten geselecteerd", count: 0 };

	db.delete(gemeenten).where(inArray(gemeenten.id, ids)).run();

	revalidatePath("/admin/gemeenten-beheer");
	revalidatePath("/gemeenten");

	return { count: ids.length };
}
