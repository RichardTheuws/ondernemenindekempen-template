"use server";

import { validateSession } from "@/lib/auth";
import { db, sqlite } from "@/lib/db";
import { associations, businesses, claims, profileUsers } from "@/lib/db/schema";
import { gemeenten } from "@/lib/db/schema";
import {
	sendAgencyNotificationEmail,
	sendClaimApprovedEmail,
	sendClaimRejectedEmail,
} from "@/lib/email";
import { getEntityName } from "@/lib/entity-utils";
import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";

function getClaimantEmail(claimantId: number): string | null {
	const user = db
		.select({ email: profileUsers.email })
		.from(profileUsers)
		.where(eq(profileUsers.id, claimantId))
		.get();
	return user?.email ?? null;
}

function getClaimantName(claimantId: number): string {
	const user = db
		.select({ name: profileUsers.name })
		.from(profileUsers)
		.where(eq(profileUsers.id, claimantId))
		.get();
	return user?.name ?? "Onbekend";
}

export async function approveClaim(claimId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim) return { error: "Claim niet gevonden" };

	db.update(claims)
		.set({
			status: "approved",
			decidedAt: new Date(),
			decidedBy: user.id,
		})
		.where(eq(claims.id, claimId))
		.run();

	if (claim.entityType === "business") {
		db.update(businesses)
			.set({
				claimedBy: claim.claimantId,
				updatedAt: new Date(),
			})
			.where(eq(businesses.id, claim.entityId))
			.run();
	}
	if (claim.entityType === "association") {
		db.update(associations)
			.set({
				claimedBy: claim.claimantId,
				updatedAt: new Date(),
			})
			.where(eq(associations.id, claim.entityId))
			.run();
	}
	if (claim.entityType === "gemeente") {
		db.update(gemeenten)
			.set({
				claimedBy: claim.claimantId,
				updatedAt: new Date(),
			})
			.where(eq(gemeenten.id, claim.entityId))
			.run();
	}

	// Notify claimant via email
	const email = getClaimantEmail(claim.claimantId);
	if (email) {
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendClaimApprovedEmail(email, entityName).catch(() => {});
	}

	// Send welcome message in inbox from admin
	try {
		const now = Math.floor(Date.now() / 1000);
		const welcomeSubject = "Welkom bij Ondernemen in de Kempen!";
		const welcomeBody =
			"Welkom! Leuk dat je je profiel hebt geclaimd op Ondernemen in de Kempen.\n\nIk ben Richard, de beheerder van dit platform. Mocht je vragen hebben over je profiel, de bedrijvengids of het platform, dan kun je me hier direct bereiken.\n\nSucces met je profiel!";
		const convResult = sqlite
			.prepare(
				"INSERT INTO conversations (subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at) VALUES (?, ?, 0, 1, ?, 'active', ?)",
			)
			.run(welcomeSubject, claim.claimantId, now, now);
		const conversationId = Number(convResult.lastInsertRowid);
		sqlite
			.prepare(
				"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, 0, ?, ?)",
			)
			.run(conversationId, welcomeBody, now);
	} catch (err) {
		console.error("[CLAIMS] Failed to create welcome message:", err);
	}

	// If this is a manager claim, send the agency notification email to the client
	if (claim.managementType === "manager" && claim.clientEmail) {
		const agencyName = getClaimantName(claim.claimantId);
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendAgencyNotificationEmail(claim.clientEmail, agencyName, entityName, claimId).catch(() => {});

		// Record when the client was notified
		db.update(claims).set({ clientNotifiedAt: new Date() }).where(eq(claims.id, claimId)).run();
	}

	revalidatePath("/admin/claims");
	revalidatePath("/admin");
	revalidatePath("/");
	return {};
}

export async function rejectClaim(claimId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim) return { error: "Claim niet gevonden" };

	db.update(claims)
		.set({
			status: "rejected",
			decidedAt: new Date(),
			decidedBy: user.id,
		})
		.where(eq(claims.id, claimId))
		.run();

	// Notify claimant via email
	const email = getClaimantEmail(claim.claimantId);
	if (email) {
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendClaimRejectedEmail(email, entityName).catch(() => {});
	}

	revalidatePath("/admin/claims");
	revalidatePath("/admin");
	return {};
}

export async function revokeClaim(claimId: number): Promise<{ error?: string }> {
	const user = await validateSession();
	if (!user) return { error: "Niet geautoriseerd" };

	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim) return { error: "Claim niet gevonden" };

	db.update(claims)
		.set({
			status: "revoked",
			decidedAt: new Date(),
			decidedBy: user.id,
		})
		.where(eq(claims.id, claimId))
		.run();

	if (claim.entityType === "business") {
		db.update(businesses)
			.set({
				claimedBy: null,
				updatedAt: new Date(),
			})
			.where(eq(businesses.id, claim.entityId))
			.run();
	}
	if (claim.entityType === "association") {
		db.update(associations)
			.set({
				claimedBy: null,
				updatedAt: new Date(),
			})
			.where(eq(associations.id, claim.entityId))
			.run();
	}
	if (claim.entityType === "gemeente") {
		db.update(gemeenten)
			.set({
				claimedBy: null,
				updatedAt: new Date(),
			})
			.where(eq(gemeenten.id, claim.entityId))
			.run();
	}

	revalidatePath("/admin/claims");
	revalidatePath("/admin");
	return {};
}
