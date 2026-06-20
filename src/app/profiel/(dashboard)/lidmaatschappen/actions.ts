"use server";

import { db } from "@/lib/db";
import { associations, businessAssociations, businesses, claims } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq, isNull, ne } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Max aantal zichtbare lidmaatschappen per bedrijf (anti-ruis, PRD §8 soft-cap). */
const MAX_MEMBERSHIPS = 12;

/** Verifieert dat de ingelogde gebruiker een goedgekeurde claim op dit bedrijf heeft. */
function ownsBusiness(userId: number, businessId: number): boolean {
	const claim = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.claimantId, userId),
				eq(claims.entityType, "business"),
				eq(claims.entityId, businessId),
				eq(claims.status, "approved"),
			),
		)
		.get();
	return !!claim;
}

function backTo(param?: string): never {
	redirect(`/profiel/lidmaatschappen${param ? `?${param}` : ""}`);
}

/** Revalideer de pagina's waar dit lidmaatschap zichtbaar is. */
function revalidateMembership(businessId: number, associationId: number): void {
	revalidatePath("/profiel/lidmaatschappen");
	const biz = db
		.select({ slug: businesses.slug })
		.from(businesses)
		.where(eq(businesses.id, businessId))
		.get();
	if (biz) revalidatePath(`/bedrijvengids/${biz.slug}`);
	const assoc = db
		.select({ slug: associations.slug })
		.from(associations)
		.where(eq(associations.id, associationId))
		.get();
	if (assoc) revalidatePath(`/ondernemersverenigingen/${assoc.slug}`);
}

export async function addMembership(formData: FormData): Promise<void> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const businessId = Number(formData.get("businessId"));
	const associationId = Number(formData.get("associationId"));
	if (!businessId || !associationId) backTo("fout=ongeldig");
	if (!ownsBusiness(session.id, businessId)) backTo("fout=geenrecht");

	// Vereniging moet bestaan en actief zijn.
	const assoc = db
		.select({ id: associations.id })
		.from(associations)
		.where(and(eq(associations.id, associationId), eq(associations.status, "active")))
		.get();
	if (!assoc) backTo("fout=onbekend");

	// Soft-cap op aantal actieve lidmaatschappen.
	const active = db
		.select({ id: businessAssociations.id })
		.from(businessAssociations)
		.where(
			and(
				eq(businessAssociations.businessId, businessId),
				isNull(businessAssociations.deletedAt),
				ne(businessAssociations.status, "rejected"),
			),
		)
		.all();
	if (active.length >= MAX_MEMBERSHIPS) backTo("fout=max");

	// Bestaande rij (incl. soft-deleted/rejected) hergebruiken i.p.v. dubbele.
	const existing = db
		.select()
		.from(businessAssociations)
		.where(
			and(
				eq(businessAssociations.businessId, businessId),
				eq(businessAssociations.associationId, associationId),
			),
		)
		.get();

	if (existing) {
		if (existing.deletedAt === null && existing.status !== "rejected") {
			backTo("ok=bestond"); // al actief lid
		}
		db.update(businessAssociations)
			.set({
				status: "self_declared",
				source: "member_self",
				createdAt: new Date(),
				deletedAt: null,
				confirmedAt: null,
				confirmedBy: null,
			})
			.where(eq(businessAssociations.id, existing.id))
			.run();
	} else {
		db.insert(businessAssociations)
			.values({
				businessId,
				associationId,
				status: "self_declared",
				source: "member_self",
				createdAt: new Date(),
			})
			.run();
	}

	revalidateMembership(businessId, associationId);
	backTo("ok=toegevoegd");
}

export async function removeMembership(formData: FormData): Promise<void> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const businessId = Number(formData.get("businessId"));
	const associationId = Number(formData.get("associationId"));
	if (!businessId || !associationId) backTo("fout=ongeldig");
	if (!ownsBusiness(session.id, businessId)) backTo("fout=geenrecht");

	db.update(businessAssociations)
		.set({ deletedAt: new Date() })
		.where(
			and(
				eq(businessAssociations.businessId, businessId),
				eq(businessAssociations.associationId, associationId),
				isNull(businessAssociations.deletedAt),
			),
		)
		.run();

	revalidateMembership(businessId, associationId);
	backTo("ok=verwijderd");
}
