"use server";

import { db, sqlite } from "@/lib/db";
import {
	events,
	associations,
	businessCategories,
	businessTags,
	businesses,
	categories,
	claims,
	entityNews,
	gemeenten,
	messages,
	profileEditHistory,
	tags,
} from "@/lib/db/schema";
import { notifyBusinessDeletion, notifyProfileEdit } from "@/lib/notifications";
import { validateProfileSession } from "@/lib/profile-auth";
import { generateSlug } from "@/lib/text-utils";
import { and, eq, inArray, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { ENTITY_FIELDS } from "./entity-fields";

interface FormState {
	success: boolean;
	error: string | null;
}

export async function updateProfile(_prev: FormState, formData: FormData): Promise<FormState> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));

	if (!entityType || !entityId) {
		return { success: false, error: "Ongeldige aanvraag." };
	}

	const fields = ENTITY_FIELDS[entityType];
	if (!fields) {
		return { success: false, error: "Ongeldig entity type." };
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

	// Get current entity data
	let currentEntity: Record<string, unknown> | undefined;
	if (entityType === "business") {
		currentEntity = db
			.select()
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get() as unknown as Record<string, unknown>;
	} else if (entityType === "association") {
		currentEntity = db
			.select()
			.from(associations)
			.where(eq(associations.id, entityId))
			.get() as unknown as Record<string, unknown>;
	} else if (entityType === "gemeente") {
		currentEntity = db
			.select()
			.from(gemeenten)
			.where(eq(gemeenten.id, entityId))
			.get() as unknown as Record<string, unknown>;
	}

	if (!currentEntity) {
		return { success: false, error: "Entiteit niet gevonden." };
	}

	const entityName = (currentEntity.name as string) ?? "Onbekend";
	const changes: {
		field: string;
		oldValue: string | null;
		newValue: string | null;
	}[] = [];

	for (const field of fields) {
		let newValue: string | null;
		let oldValue: string | null;

		if (field.type === "urls" || field.type === "images") {
			const rawText = (formData.get(field.name) as string | null)?.trim() || "";
			const urls = rawText
				.split("\n")
				.map((u) => u.trim())
				.filter(Boolean);
			newValue = urls.length > 0 ? JSON.stringify(urls) : null;
			const currentArr = currentEntity[field.name] as string[] | null;
			oldValue = currentArr && currentArr.length > 0 ? JSON.stringify(currentArr) : null;
		} else {
			newValue = (formData.get(field.name) as string | null)?.trim() || null;
			oldValue = (currentEntity[field.name] as string | null) ?? null;
		}

		if (newValue !== oldValue) {
			changes.push({ field: field.name, oldValue, newValue });
		}
	}

	// Detect category/tag changes for businesses
	let categoryChanged = false;
	let tagChanged = false;
	let newCategoryIds: number[] = [];
	let newTagNames: string[] = [];
	let needFtsRebuild = false;

	if (entityType === "business") {
		// Categories
		const rawCategoryIds = (formData.get("categoryIds") as string | null) ?? "";
		newCategoryIds = rawCategoryIds
			.split(",")
			.map((s) => Number(s.trim()))
			.filter((n) => !Number.isNaN(n) && n > 0);
		if (newCategoryIds.length > 3) {
			return { success: false, error: "Maximaal 3 categorieën toegestaan." };
		}
		// Validate each category exists
		if (newCategoryIds.length > 0) {
			const existingCats = db
				.select({ id: categories.id })
				.from(categories)
				.where(inArray(categories.id, newCategoryIds))
				.all();
			if (existingCats.length !== newCategoryIds.length) {
				return { success: false, error: "Een of meer geselecteerde categorieën bestaan niet." };
			}
		}
		const currentCatIds = db
			.select({ categoryId: businessCategories.categoryId })
			.from(businessCategories)
			.where(eq(businessCategories.businessId, entityId))
			.all()
			.map((r) => r.categoryId)
			.sort((a, b) => a - b);
		const sortedNewCatIds = [...newCategoryIds].sort((a, b) => a - b);
		categoryChanged = JSON.stringify(currentCatIds) !== JSON.stringify(sortedNewCatIds);

		// Tags
		const rawTagNames = (formData.get("tagNames") as string | null) ?? "";
		newTagNames = rawTagNames
			.split(",")
			.map((s) => s.trim())
			.filter(Boolean)
			.filter((v, i, a) => a.findIndex((t) => t.toLowerCase() === v.toLowerCase()) === i);
		if (newTagNames.length > 10) {
			return { success: false, error: "Maximaal 10 tags toegestaan." };
		}
		for (const tagName of newTagNames) {
			if (tagName.length > 50) {
				return { success: false, error: `Tag "${tagName}" is te lang (max 50 tekens).` };
			}
		}
		const currentTagNames = db
			.select({ name: tags.name })
			.from(businessTags)
			.innerJoin(tags, eq(businessTags.tagId, tags.id))
			.where(eq(businessTags.businessId, entityId))
			.all()
			.map((r) => r.name.toLowerCase())
			.sort();
		const sortedNewTagNames = [...newTagNames].map((t) => t.toLowerCase()).sort();
		tagChanged = JSON.stringify(currentTagNames) !== JSON.stringify(sortedNewTagNames);
	}

	if (changes.length === 0 && !categoryChanged && !tagChanged) {
		return { success: false, error: "Geen wijzigingen gevonden." };
	}

	// Validate required fields
	const nameChange = changes.find((c) => c.field === "name");
	if (nameChange && !nameChange.newValue) {
		return { success: false, error: "Bedrijfsnaam is verplicht." };
	}

	try {
		// Build update object for field changes
		if (changes.length > 0) {
			const updateData: Record<string, unknown> = { updatedAt: new Date() };
			for (const change of changes) {
				if (change.field === "imageUrls") {
					updateData[change.field] = change.newValue ? JSON.parse(change.newValue) : [];
				} else {
					updateData[change.field] = change.newValue;
				}
			}

			// If name changed for a business, regenerate slug
			let oldSlug: string | undefined;
			if (entityType === "business" && nameChange?.newValue) {
				oldSlug = currentEntity.slug as string;
				let newSlug = generateSlug(nameChange.newValue);
				let suffix = 2;
				while (
					db
						.select({ id: businesses.id })
						.from(businesses)
						.where(and(eq(businesses.slug, newSlug), ne(businesses.id, entityId)))
						.get()
				) {
					newSlug = `${generateSlug(nameChange.newValue)}-${suffix}`;
					suffix++;
				}
				updateData.slug = newSlug;
			}

			// Apply field update
			if (entityType === "business") {
				db.update(businesses).set(updateData).where(eq(businesses.id, entityId)).run();
			} else if (entityType === "association") {
				db.update(associations).set(updateData).where(eq(associations.id, entityId)).run();
			} else if (entityType === "gemeente") {
				db.update(gemeenten).set(updateData).where(eq(gemeenten.id, entityId)).run();
			}

			if (oldSlug) {
				revalidatePath(`/bedrijvengids/${oldSlug}`);
			}
		}

		// Rebuild FTS if relevant business fields changed
		if (
			entityType === "business" &&
			changes.some((c) => ["name", "shortDescription", "longDescription"].includes(c.field))
		) {
			needFtsRebuild = true;
		}

		// Handle category changes
		if (categoryChanged && entityType === "business") {
			const oldCatNames = db
				.select({ name: categories.name })
				.from(businessCategories)
				.innerJoin(categories, eq(businessCategories.categoryId, categories.id))
				.where(eq(businessCategories.businessId, entityId))
				.all()
				.map((r) => r.name);

			db.delete(businessCategories).where(eq(businessCategories.businessId, entityId)).run();
			for (const catId of newCategoryIds) {
				db.insert(businessCategories).values({ businessId: entityId, categoryId: catId }).run();
			}

			const newCatNames =
				newCategoryIds.length > 0
					? db
							.select({ name: categories.name })
							.from(categories)
							.where(inArray(categories.id, newCategoryIds))
							.all()
							.map((r) => r.name)
					: [];

			changes.push({
				field: "categories",
				oldValue: oldCatNames.join(", ") || null,
				newValue: newCatNames.join(", ") || null,
			});
		}

		// Handle tag changes
		if (tagChanged && entityType === "business") {
			const oldTagNamesList = db
				.select({ name: tags.name })
				.from(businessTags)
				.innerJoin(tags, eq(businessTags.tagId, tags.id))
				.where(eq(businessTags.businessId, entityId))
				.all()
				.map((r) => r.name);

			db.delete(businessTags).where(eq(businessTags.businessId, entityId)).run();

			for (const tagName of newTagNames) {
				// Look up existing tag (case-insensitive)
				let tag = db.select({ id: tags.id }).from(tags).where(eq(tags.name, tagName)).get();

				if (!tag) {
					// Try case-insensitive via raw SQL
					tag = sqlite
						.prepare("SELECT id FROM tags WHERE LOWER(name) = LOWER(?) LIMIT 1")
						.get(tagName) as { id: number } | undefined;
				}

				if (!tag) {
					// Create new tag
					const slug = generateSlug(tagName);
					const result = db.insert(tags).values({ name: tagName, slug }).run();
					db.insert(businessTags)
						.values({ businessId: entityId, tagId: Number(result.lastInsertRowid) })
						.run();
				} else {
					db.insert(businessTags).values({ businessId: entityId, tagId: tag.id }).run();
				}
			}

			changes.push({
				field: "tags",
				oldValue: oldTagNamesList.join(", ") || null,
				newValue: newTagNames.join(", ") || null,
			});

			needFtsRebuild = true;
		}

		// Rebuild FTS if needed
		if (needFtsRebuild && entityType === "business") {
			const { rebuildFts } = await import("@/lib/db/search");
			rebuildFts();
		}

		// Record history
		for (const change of changes) {
			db.insert(profileEditHistory)
				.values({
					entityType: entityType as "business" | "association" | "gemeente",
					entityId,
					userId: session.id,
					fieldName: change.field,
					oldValue: change.oldValue,
					newValue: change.newValue,
				})
				.run();
		}

		// Notify admin
		const fieldNames = changes.map((c) => c.field).join(", ");
		await notifyProfileEdit({
			entityType,
			entityName: nameChange ? (nameChange.newValue ?? entityName) : entityName,
			userName: session.name,
			fieldName: fieldNames,
		});

		// Revalidate entity page + homepage (featured/recent profiles)
		if (entityType === "business") {
			const b = db
				.select({ slug: businesses.slug })
				.from(businesses)
				.where(eq(businesses.id, entityId))
				.get();
			if (b) revalidatePath(`/bedrijvengids/${b.slug}`);
			revalidatePath("/bedrijvengids");
			revalidatePath("/");
		} else if (entityType === "association") {
			revalidatePath("/ondernemersverenigingen");
		} else if (entityType === "gemeente") {
			const g = db
				.select({ slug: gemeenten.slug })
				.from(gemeenten)
				.where(eq(gemeenten.id, entityId))
				.get();
			if (g) revalidatePath(`/de-kempen/${g.slug}`);
		}

		revalidatePath("/profiel/bewerken");
		return { success: true, error: null };
	} catch (err) {
		console.error("[PROFILE_EDIT] Update failed:", err);
		return { success: false, error: "Er ging iets mis bij het opslaan. Probeer het opnieuw." };
	}
}

export async function deleteBusinessAction(formData: FormData): Promise<void> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));

	if (entityType !== "business" || !entityId) {
		redirect("/profiel/bewerken");
	}

	// Verify approved claim
	const claim = db
		.select()
		.from(claims)
		.where(
			and(
				eq(claims.claimantId, session.id),
				eq(claims.entityType, "business"),
				eq(claims.entityId, entityId),
				eq(claims.status, "approved"),
			),
		)
		.get();

	if (!claim) {
		redirect("/profiel/bewerken");
	}

	const business = db
		.select({ name: businesses.name, slug: businesses.slug })
		.from(businesses)
		.where(eq(businesses.id, entityId))
		.get();

	if (!business) {
		redirect("/profiel/bewerken");
	}

	// Delete all related data
	db.delete(businessCategories).where(eq(businessCategories.businessId, entityId)).run();
	db.delete(businessTags).where(eq(businessTags.businessId, entityId)).run();
	db.delete(profileEditHistory)
		.where(
			and(eq(profileEditHistory.entityType, "business"), eq(profileEditHistory.entityId, entityId)),
		)
		.run();
	db.delete(entityNews)
		.where(and(eq(entityNews.entityType, "business"), eq(entityNews.entityId, entityId)))
		.run();
	db.delete(events)
		.where(and(eq(events.entityType, "business"), eq(events.entityId, entityId)))
		.run();
	db.delete(messages)
		.where(and(eq(messages.entityType, "business"), eq(messages.entityId, entityId)))
		.run();
	db.delete(claims)
		.where(and(eq(claims.entityType, "business"), eq(claims.entityId, entityId)))
		.run();

	// Delete the business
	db.delete(businesses).where(eq(businesses.id, entityId)).run();

	// Rebuild FTS
	const { rebuildFts } = await import("@/lib/db/search");
	rebuildFts();

	// Notify admin
	await notifyBusinessDeletion({
		businessName: business.name,
		userName: session.name,
	});

	revalidatePath("/bedrijvengids");
	revalidatePath(`/bedrijvengids/${business.slug}`);
	revalidatePath("/profiel/bewerken");
	revalidatePath("/profiel");
	revalidatePath("/");

	redirect("/profiel");
}
