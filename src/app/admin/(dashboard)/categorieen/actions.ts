"use server";

import { requireAdmin, validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { businessCategories, categories } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function createCategory(formData: FormData) {
	await requireAdmin();
	const name = (formData.get("name") as string)?.trim();
	const parentId = formData.get("parentId") ? Number(formData.get("parentId")) : null;
	if (!name) return;

	const slug = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

	db.insert(categories).values({ name, slug, parentId, sortOrder: 0 }).run();

	revalidatePath("/admin/categorieen");
}

export async function updateCategory(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	const name = (formData.get("name") as string)?.trim();
	if (!id || !name) return;

	db.update(categories).set({ name }).where(eq(categories.id, id)).run();
	revalidatePath("/admin/categorieen");
}

export async function deleteCategory(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	if (!id) return;

	db.delete(businessCategories).where(eq(businessCategories.categoryId, id)).run();
	db.delete(categories).where(eq(categories.parentId, id)).run();
	db.delete(categories).where(eq(categories.id, id)).run();
	revalidatePath("/admin/categorieen");
}

export async function bulkDeleteCategories(
	ids: number[],
): Promise<{ error?: string; count: number }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd", count: 0 };
	if (ids.length === 0) return { error: "Geen categorieen geselecteerd", count: 0 };

	for (const id of ids) {
		db.delete(businessCategories).where(eq(businessCategories.categoryId, id)).run();
		db.delete(categories).where(eq(categories.parentId, id)).run();
		db.delete(categories).where(eq(categories.id, id)).run();
	}

	revalidatePath("/admin/categorieen");
	revalidatePath("/bedrijvengids");
	return { count: ids.length };
}

export async function updateSortOrder(
	updates: { id: number; sortOrder: number }[],
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	for (const { id, sortOrder } of updates) {
		db.update(categories).set({ sortOrder }).where(eq(categories.id, id)).run();
	}

	revalidatePath("/admin/categorieen");
	return {};
}
