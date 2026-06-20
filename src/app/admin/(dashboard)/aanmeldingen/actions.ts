"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function approveBusinessAction(id: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	db.update(businesses)
		.set({
			status: "active",
			approvedAt: new Date(),
			updatedAt: new Date(),
		})
		.where(eq(businesses.id, id))
		.run();

	// Rebuild FTS index to include newly approved business
	const { rebuildFts } = await import("@/lib/db/search");
	rebuildFts();

	revalidatePath("/admin/aanmeldingen");
	revalidatePath("/admin");
	revalidatePath("/bedrijvengids");
	revalidatePath("/");
	return {};
}

export async function rejectBusinessAction(id: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	db.update(businesses)
		.set({
			status: "archived",
			updatedAt: new Date(),
		})
		.where(eq(businesses.id, id))
		.run();

	revalidatePath("/admin/aanmeldingen");
	revalidatePath("/admin");
	return {};
}
