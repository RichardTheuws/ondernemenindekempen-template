"use server";

import { db, sqlite } from "@/lib/db";
import { associations, businesses, claims, gemeenten } from "@/lib/db/schema";
import { notifyNewClaim } from "@/lib/notifications";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq, gt } from "drizzle-orm";
import { redirect } from "next/navigation";

export async function submitClaimAction(
	_prevState: { error?: string; success?: string } | null,
	formData: FormData,
): Promise<{ error?: string; success?: string } | null> {
	const user = await validateProfileSession();
	if (!user) {
		redirect("/profiel/login");
	}

	const entityType = formData.get("entityType") as string;
	const entityId = Number(formData.get("entityId"));
	const managementType = (formData.get("managementType") as string) || "owner";
	const clientEmail = (formData.get("clientEmail") as string)?.trim() || null;

	if (!entityType || !entityId || !["business", "association", "gemeente"].includes(entityType)) {
		return { error: "Ongeldige aanvraag." };
	}

	if (!["owner", "manager"].includes(managementType)) {
		return { error: "Ongeldig beheertype." };
	}

	// Validate clientEmail if managementType is 'manager'
	if (managementType === "manager") {
		if (!clientEmail) {
			return { error: "E-mailadres van de contactpersoon is verplicht bij klantbeheer." };
		}
		const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
		if (!emailRegex.test(clientEmail)) {
			return { error: "Ongeldig e-mailadres." };
		}
	}

	// Verify entity exists
	let entityName = "";
	if (entityType === "business") {
		const b = db
			.select({ name: businesses.name })
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		if (!b) return { error: "Bedrijf niet gevonden." };
		entityName = b.name;
	} else if (entityType === "association") {
		const a = db
			.select({ name: associations.name })
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		if (!a) return { error: "Vereniging niet gevonden." };
		entityName = a.name;
	} else if (entityType === "gemeente") {
		const g = db
			.select({ name: gemeenten.name })
			.from(gemeenten)
			.where(eq(gemeenten.id, entityId))
			.get();
		if (!g) return { error: "Gemeente niet gevonden." };
		entityName = g.name;
	}

	// Check: no active claim on this entity
	const activeClaim = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.entityType, entityType as "business" | "association" | "gemeente"),
				eq(claims.entityId, entityId),
				eq(claims.status, "approved"),
			),
		)
		.get();

	if (activeClaim) {
		return { error: "Dit profiel is al geclaimd door iemand anders." };
	}

	// Check: no pending claim on this entity by this user
	const pendingClaim = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.entityType, entityType as "business" | "association" | "gemeente"),
				eq(claims.entityId, entityId),
				eq(claims.claimantId, user.id),
				eq(claims.status, "pending"),
			),
		)
		.get();

	if (pendingClaim) {
		return { error: "Je hebt al een lopende claim op dit profiel." };
	}

	// Check: no recent rejection (30 days)
	const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
	const recentRejection = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.entityType, entityType as "business" | "association" | "gemeente"),
				eq(claims.entityId, entityId),
				eq(claims.claimantId, user.id),
				eq(claims.status, "rejected"),
				gt(claims.decidedAt, thirtyDaysAgo),
			),
		)
		.get();

	if (recentRejection) {
		return {
			error: "Je eerdere claim op dit profiel is afgewezen. Je kunt na 30 dagen opnieuw proberen.",
		};
	}

	// Check: max 5 claims per user per day
	const today = new Date();
	today.setHours(0, 0, 0, 0);
	const claimsToday = sqlite
		.prepare("SELECT COUNT(*) as count FROM claims WHERE claimant_id = ? AND requested_at > ?")
		.get(user.id, Math.floor(today.getTime() / 1000)) as { count: number };

	if (claimsToday.count >= 5) {
		return { error: "Je kunt maximaal 5 claims per dag indienen. Probeer het morgen opnieuw." };
	}

	// Create claim
	const claimResult = db
		.insert(claims)
		.values({
			entityType: entityType as "business" | "association" | "gemeente",
			entityId,
			claimantId: user.id,
			status: "pending",
			verificationMethod: "admin_manual",
			managementType: managementType as "owner" | "manager",
			clientEmail: managementType === "manager" ? clientEmail : null,
		})
		.run();

	// Send notification
	const managementLabel = managementType === "manager" ? " (klantbeheer)" : "";
	await notifyNewClaim({
		claimId: Number(claimResult.lastInsertRowid),
		entityType,
		entityName,
		claimantName: `${user.name}${managementLabel}`,
		claimantPhone: user.phone,
	});

	redirect("/profiel?claim=ingediend");
}
