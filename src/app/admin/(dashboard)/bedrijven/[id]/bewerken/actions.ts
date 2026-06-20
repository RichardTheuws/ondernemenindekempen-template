"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { businessCategories, businessTags, businesses } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function updateBusinessAction(
	id: number,
	_prevState: { error?: string; success?: boolean } | null,
	formData: FormData,
): Promise<{ error?: string; success?: boolean }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const name = formData.get("name") as string;
	const slug = formData.get("slug") as string;

	if (!name?.trim() || !slug?.trim()) {
		return { error: "Naam en slug zijn verplicht" };
	}

	// Parse category and tag IDs from form
	const categoryIds = formData
		.getAll("categoryIds")
		.map((v) => Number.parseInt(v as string, 10))
		.filter((n) => !Number.isNaN(n));

	const tagIds = formData
		.getAll("tagIds")
		.map((v) => Number.parseInt(v as string, 10))
		.filter((n) => !Number.isNaN(n));

	if (categoryIds.length > 3) {
		return { error: "Maximaal 3 categorieen toegestaan" };
	}

	// Update business fields
	db.update(businesses)
		.set({
			name: name.trim(),
			slug: slug.trim(),
			kvk: (formData.get("kvk") as string)?.trim() || null,
			btw: (formData.get("btw") as string)?.trim() || null,
			contactPerson: (formData.get("contactPerson") as string)?.trim() || null,
			email: (formData.get("email") as string)?.trim() || null,
			phone: (formData.get("phone") as string)?.trim() || null,
			website: (formData.get("website") as string)?.trim() || null,
			street: (formData.get("street") as string)?.trim() || null,
			postalCode: (formData.get("postalCode") as string)?.trim() || null,
			city: (formData.get("city") as string)?.trim() || null,
			province: (formData.get("province") as string)?.trim() || null,
			shortDescription: (formData.get("shortDescription") as string)?.trim() || null,
			longDescription: (formData.get("longDescription") as string)?.trim() || null,
			logoUrl: (formData.get("logoUrl") as string)?.trim() || null,
			imageUrls: formData
				.getAll("imageUrls")
				.map((v) => (v as string).trim())
				.filter(Boolean),
			status: (formData.get("status") as "active" | "pending" | "archived") ?? "active",
			updatedAt: new Date(),
		})
		.where(eq(businesses.id, id))
		.run();

	// Update categories: delete all, then insert new
	db.delete(businessCategories).where(eq(businessCategories.businessId, id)).run();
	for (const categoryId of categoryIds) {
		db.insert(businessCategories).values({ businessId: id, categoryId }).run();
	}

	// Update tags: delete all, then insert new
	db.delete(businessTags).where(eq(businessTags.businessId, id)).run();
	for (const tagId of tagIds) {
		db.insert(businessTags).values({ businessId: id, tagId }).run();
	}

	// Rebuild FTS index to reflect changes
	const { rebuildFts } = await import("@/lib/db/search");
	rebuildFts();

	revalidatePath("/admin/bedrijven");
	revalidatePath(`/bedrijvengids/${slug}`);
	revalidatePath("/bedrijvengids");
	revalidatePath("/");

	return { success: true };
}

export async function deleteBusinessAction(id: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	// Delete related data first
	db.delete(businessCategories).where(eq(businessCategories.businessId, id)).run();
	db.delete(businessTags).where(eq(businessTags.businessId, id)).run();

	// Delete the business
	db.delete(businesses).where(eq(businesses.id, id)).run();

	// Rebuild FTS index
	const { rebuildFts } = await import("@/lib/db/search");
	rebuildFts();

	revalidatePath("/admin/bedrijven");
	revalidatePath("/bedrijvengids");
	revalidatePath("/");

	redirect("/admin/bedrijven");
}
