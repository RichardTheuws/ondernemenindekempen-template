import { sqlite } from "@/lib/db";

export interface ReconfirmationDraft {
	id: number;
	claimId: number;
	businessId: number;
	businessName: string;
	toEmail: string;
	toName: string | null;
	confirmationToken: string;
	expiresAt: number;
	status: string;
	sentAt: number | null;
	confirmedAt: number | null;
	withdrawnAt: number | null;
}

interface RawDraft {
	id: number;
	claim_id: number;
	business_id: number;
	business_name: string;
	to_email: string;
	to_name: string | null;
	confirmation_token: string;
	expires_at: number;
	status: string;
	sent_at: number | null;
	confirmed_at: number | null;
	withdrawn_at: number | null;
}

function mapRow(r: RawDraft): ReconfirmationDraft {
	return {
		id: r.id,
		claimId: r.claim_id,
		businessId: r.business_id,
		businessName: r.business_name,
		toEmail: r.to_email,
		toName: r.to_name,
		confirmationToken: r.confirmation_token,
		expiresAt: r.expires_at,
		status: r.status,
		sentAt: r.sent_at,
		confirmedAt: r.confirmed_at,
		withdrawnAt: r.withdrawn_at,
	};
}

/**
 * Read-only peek: vind een draft op token, mits niet verlopen en niet al afgehandeld.
 */
export function peekReconfirmationDraft(token: string): ReconfirmationDraft | null {
	const now = Math.floor(Date.now() / 1000);
	const row = sqlite
		.prepare(
			`SELECT * FROM claim_reconfirmation_drafts
			 WHERE confirmation_token = ? AND expires_at > ?
			   AND status IN ('pending', 'sent')`,
		)
		.get(token, now) as RawDraft | undefined;
	return row ? mapRow(row) : null;
}

/**
 * Markeer de draft als 'confirmed' + zet de bijbehorende claim terug op 'approved'
 * + zet businesses.claimed_by terug op de oorspronkelijke claimant_id.
 */
export function confirmClaim(token: string): {
	success: boolean;
	error?: string;
	businessId?: number;
	claimantId?: number;
} {
	const draft = peekReconfirmationDraft(token);
	if (!draft) return { success: false, error: "invalid-or-expired" };

	const claim = sqlite
		.prepare("SELECT id, claimant_id FROM claims WHERE id = ?")
		.get(draft.claimId) as { id: number; claimant_id: number } | undefined;
	if (!claim) return { success: false, error: "claim-missing" };

	const now = Math.floor(Date.now() / 1000);
	const tx = sqlite.transaction(() => {
		sqlite
			.prepare(
				`UPDATE claim_reconfirmation_drafts
				 SET status = 'confirmed', confirmed_at = ? WHERE id = ?`,
			)
			.run(now, draft.id);
		sqlite
			.prepare(
				`UPDATE claims SET
				   status = 'approved',
				   admin_notes = COALESCE(admin_notes, '') || ' [reconfirmed by user via reconfirmation-mail]',
				   decided_at = ?
				 WHERE id = ?`,
			)
			.run(now, draft.claimId);
		sqlite
			.prepare("UPDATE businesses SET claimed_by = ?, updated_at = ? WHERE id = ?")
			.run(claim.claimant_id, now, draft.businessId);
	});

	try {
		tx();
		return { success: true, businessId: draft.businessId, claimantId: claim.claimant_id };
	} catch (e) {
		return { success: false, error: (e as Error).message };
	}
}

/**
 * Markeer de draft als 'withdrawn' + zet de bijbehorende claim op 'revoked'.
 * businesses.claimed_by blijft NULL (was al gecleared bij markering).
 */
export function withdrawClaim(token: string): {
	success: boolean;
	error?: string;
	businessId?: number;
} {
	const draft = peekReconfirmationDraft(token);
	if (!draft) return { success: false, error: "invalid-or-expired" };

	const now = Math.floor(Date.now() / 1000);
	const tx = sqlite.transaction(() => {
		sqlite
			.prepare(
				`UPDATE claim_reconfirmation_drafts
				 SET status = 'withdrawn', withdrawn_at = ? WHERE id = ?`,
			)
			.run(now, draft.id);
		sqlite
			.prepare(
				`UPDATE claims SET
				   status = 'revoked',
				   admin_notes = COALESCE(admin_notes, '') || ' [withdrawn by user via reconfirmation-mail]',
				   decided_at = ?
				 WHERE id = ?`,
			)
			.run(now, draft.claimId);
	});

	try {
		tx();
		return { success: true, businessId: draft.businessId };
	} catch (e) {
		return { success: false, error: (e as Error).message };
	}
}
