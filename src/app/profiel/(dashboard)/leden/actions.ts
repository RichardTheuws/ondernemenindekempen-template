"use server";

import { db } from "@/lib/db";
import { associations, businessAssociations, businesses, claims } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq, isNull } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

/** Verifieert dat de ingelogde gebruiker een goedgekeurde claim op deze vereniging heeft. */
function ownsAssociation(userId: number, associationId: number): boolean {
	const claim = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.claimantId, userId),
				eq(claims.entityType, "association"),
				eq(claims.entityId, associationId),
				eq(claims.status, "approved"),
			),
		)
		.get();
	return !!claim;
}

function backTo(param?: string): never {
	redirect(`/profiel/leden${param ? `?${param}` : ""}`);
}

function revalidateMembership(businessId: number, associationId: number): void {
	revalidatePath("/profiel/leden");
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

async function curate(formData: FormData, status: "confirmed" | "rejected"): Promise<never> {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const associationId = Number(formData.get("associationId"));
	const businessId = Number(formData.get("businessId"));
	if (!associationId || !businessId) backTo("fout=ongeldig");
	if (!ownsAssociation(session.id, associationId)) backTo("fout=geenrecht");

	db.update(businessAssociations)
		.set(
			status === "confirmed"
				? { status: "confirmed", confirmedAt: new Date(), confirmedBy: session.id }
				: { status: "rejected", confirmedAt: null, confirmedBy: null },
		)
		.where(
			and(
				eq(businessAssociations.associationId, associationId),
				eq(businessAssociations.businessId, businessId),
				isNull(businessAssociations.deletedAt),
			),
		)
		.run();

	revalidateMembership(businessId, associationId);
	backTo(status === "confirmed" ? "ok=bevestigd" : "ok=afgewezen");
}

export async function confirmMembership(formData: FormData): Promise<void> {
	await curate(formData, "confirmed");
}

export async function rejectMembership(formData: FormData): Promise<void> {
	await curate(formData, "rejected");
}
