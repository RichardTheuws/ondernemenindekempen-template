"use server";

import { validateSession } from "@/lib/auth";
import { db } from "@/lib/db";
import { businessCategories, businessTags, businesses } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

export async function createBusinessAction(
	_prevState: { error?: string } | null,
	formData: FormData,
): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const name = formData.get("name") as string;
	let slug = (formData.get("slug") as string)?.trim();

	if (!name?.trim()) {
		return { error: "Bedrijfsnaam is verplicht" };
	}

	// Auto-generate slug from name if not provided
	if (!slug) {
		slug = name
			.trim()
			.toLowerCase()
			.replace(/[^a-z0-9\s-]/g, "")
			.replace(/\s+/g, "-")
			.replace(/-+/g, "-");
	}

	// Check slug uniqueness
	const existing = db
		.select({ id: businesses.id })
		.from(businesses)
		.where(eq(businesses.slug, slug))
		.get();
	if (existing) {
		slug = `${slug}-${Date.now()}`;
	}

	// Parse category and tag IDs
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

	const status = (formData.get("status") as "active" | "pending" | "archived") ?? "pending";

	const result = db
		.insert(businesses)
		.values({
			name: name.trim(),
			slug,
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
			status,
		})
		.run();

	const businessId = Number(result.lastInsertRowid);

	// Insert categories
	for (const categoryId of categoryIds) {
		db.insert(businessCategories).values({ businessId, categoryId }).run();
	}

	// Insert tags
	for (const tagId of tagIds) {
		db.insert(businessTags).values({ businessId, tagId }).run();
	}

	// Rebuild FTS index if business is active
	if (status === "active") {
		const { rebuildFts } = await import("@/lib/db/search");
		rebuildFts();
	}

	revalidatePath("/admin/bedrijven");
	revalidatePath("/bedrijvengids");

	redirect(`/admin/bedrijven/${businessId}/bewerken`);
}
