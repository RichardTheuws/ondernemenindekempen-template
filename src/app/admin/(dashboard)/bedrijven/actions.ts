"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import {
	businessCategories,
	businessTags,
	businesses,
	gemeenten as gemeentenTable,
} from "@/lib/db/schema";
import { type SQL, and, eq, inArray, like } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function bulkUpdateStatus(
	ids: number[],
	status: "active" | "pending" | "archived",
): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen bedrijven geselecteerd", count: 0 };

	db.update(businesses)
		.set({ status, updatedAt: new Date() })
		.where(inArray(businesses.id, ids))
		.run();

	revalidatePath("/admin/bedrijven");
	revalidatePath("/bedrijvengids");
	revalidatePath("/");

	return { count: ids.length };
}

export async function bulkDelete(ids: number[]): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	if (ids.length === 0) return { error: "Geen bedrijven geselecteerd", count: 0 };

	for (const id of ids) {
		db.delete(businessCategories).where(eq(businessCategories.businessId, id)).run();
		db.delete(businessTags).where(eq(businessTags.businessId, id)).run();
		db.delete(businesses).where(eq(businesses.id, id)).run();
	}

	const { rebuildFts } = await import("@/lib/db/search");
	rebuildFts();

	revalidatePath("/admin/bedrijven");
	revalidatePath("/bedrijvengids");
	revalidatePath("/");

	return { count: ids.length };
}

/**
 * Bulk activate ALL businesses matching the given filters.
 * Used for mass-approving OpenKVK imports per gemeente.
 */
export async function bulkActivateFiltered(filters: {
	status: string;
	search: string;
	gemeente: string;
}): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };

	// Build WHERE conditions (same logic as page.tsx)
	const conditions: SQL[] = [];

	if (filters.status && filters.status !== "alle") {
		conditions.push(eq(businesses.status, filters.status as "active" | "pending" | "archived"));
	}
	if (filters.search) {
		conditions.push(like(businesses.name, `%${filters.search}%`));
	}
	if (filters.gemeente) {
		const row = db
			.select({ dorpen: gemeentenTable.dorpen })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.slug, filters.gemeente))
			.get();
		if (row?.dorpen) {
			const dorpen = row.dorpen as string[];
			conditions.push(inArray(businesses.city, dorpen));
		}
	}

	if (conditions.length === 0) {
		return { error: "Geen filters actief — gebruik filters om te selecteren", count: 0 };
	}

	const where = and(...conditions);

	const result = db
		.update(businesses)
		.set({ status: "active", updatedAt: new Date() })
		.where(where)
		.run();

	// Rebuild FTS with new active businesses
	try {
		const { rebuildFts } = await import("@/lib/db/search");
		rebuildFts();
	} catch {
		// FTS table might not exist
	}

	revalidatePath("/admin/bedrijven");
	revalidatePath("/bedrijvengids");
	revalidatePath("/");

	return { count: result.changes };
}
