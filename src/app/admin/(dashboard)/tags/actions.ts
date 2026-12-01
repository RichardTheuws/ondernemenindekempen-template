"use server";

import { requireAdmin } from "@/lib/auth";
import { db } from "@/lib/db";
import { businessTags, tags } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

export async function createTag(formData: FormData) {
	await requireAdmin();
	const name = (formData.get("name") as string)?.trim();
	if (!name) return;

	const slug = name
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/^-|-$/g, "");

	db.insert(tags).values({ name, slug }).run();
	revalidatePath("/admin/tags");
}

export async function deleteTag(formData: FormData) {
	await requireAdmin();
	const id = Number(formData.get("id"));
	if (!id) return;

	db.delete(businessTags).where(eq(businessTags.tagId, id)).run();
	db.delete(tags).where(eq(tags.id, id)).run();
	revalidatePath("/admin/tags");
}

export async function mergeTags(formData: FormData) {
	await requireAdmin();
	const sourceId = Number(formData.get("sourceId"));
	const targetId = Number(formData.get("targetId"));
	if (!sourceId || !targetId || sourceId === targetId) return;

	// Move all business_tags from source to target
	db.update(businessTags).set({ tagId: targetId }).where(eq(businessTags.tagId, sourceId)).run();

	// Delete the source tag
	db.delete(tags).where(eq(tags.id, sourceId)).run();
	revalidatePath("/admin/tags");
}
