/**
 * Per-handler auth helpers. Thin wrappers around the existing
 * `validateProfileSession()` from `profile-auth.ts`. Each throws a
 * `CommunityError` on the wrong path — handler catches with `errorResponse()`.
 *
 * Why wrap? Two reasons:
 * 1. We need `trust_level` + `is_moderator` + `status` on the returned user
 *    for policy checks — the base `validateProfileSession()` returns only
 *    `{ id, name, phone }`.
 * 2. We need a uniform "throws on fail" contract for handler linearity —
 *    early-returns in every route get boilerplate-heavy.
 *
 * The shape here is deliberately minimal: only the fields that auth-policy
 * checks need. If a handler needs more, it does a separate SELECT.
 */
import type { Country, TrustLevel } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { CommunityError } from "./errors";

export interface CommunityUser {
	id: number;
	name: string;
	phone: string;
	email: string | null;
	status: "active" | "suspended" | "deleted";
	country: Country;
	trustLevel: TrustLevel;
	isModerator: boolean;
}

/**
 * Require a valid profile session. Returns the community-augmented user
 * record on success. Throws `E_AUTH_REQUIRED` (401) if not logged in,
 * `E_ACCOUNT_SUSPENDED` / `E_ACCOUNT_DELETED` (403) on bad account state.
 */
export async function requireProfileSession(): Promise<CommunityUser> {
	const session = await validateProfileSession();
	if (!session) {
		throw new CommunityError("E_AUTH_REQUIRED");
	}
	const row = sqlite
		.prepare(
			"SELECT id, name, phone, email, status, country_code, trust_level, is_moderator FROM profile_users WHERE id = ?",
		)
		.get(session.id) as
		| {
				id: number;
				name: string;
				phone: string;
				email: string | null;
				status: string;
				country_code: string;
				trust_level: number;
				is_moderator: number;
		  }
		| undefined;

	if (!row) {
		// Session exists but user vanished — treat as deleted.
		throw new CommunityError("E_ACCOUNT_DELETED");
	}
	if (row.status === "suspended") {
		throw new CommunityError("E_ACCOUNT_SUSPENDED");
	}
	if (row.status === "deleted") {
		throw new CommunityError("E_ACCOUNT_DELETED");
	}

	return {
		id: row.id,
		name: row.name,
		phone: row.phone,
		email: row.email,
		status: row.status as "active",
		country: (row.country_code === "be" ? "be" : "nl") as Country,
		trustLevel: clampTrust(row.trust_level),
		isModerator: row.is_moderator === 1,
	};
}

/**
 * Require the current user is a moderator. Chains through
 * `requireProfileSession()` first. Throws `E_TRUST_LEVEL_TOO_LOW` (403)
 * when logged in but not a mod — same code as other policy-gates so the
 * UI treats it uniformly.
 */
export async function requireModerator(): Promise<CommunityUser> {
	const user = await requireProfileSession();
	if (!user.isModerator) {
		throw new CommunityError("E_TRUST_LEVEL_TOO_LOW", {
			detail: "moderator-only endpoint",
		});
	}
	return user;
}

/**
 * Require the current user's trust level is >= `min`. Throws
 * `E_TRUST_LEVEL_TOO_LOW` (403) otherwise. Moderators bypass this check.
 */
export async function requireTrustLevel(min: TrustLevel): Promise<CommunityUser> {
	const user = await requireProfileSession();
	if (user.isModerator) return user;
	if (user.trustLevel < min) {
		throw new CommunityError("E_TRUST_LEVEL_TOO_LOW", {
			detail: `required >= ${min}, got ${user.trustLevel}`,
		});
	}
	return user;
}

function clampTrust(n: number): TrustLevel {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	if (n === 1) return 1;
	return 2;
}
