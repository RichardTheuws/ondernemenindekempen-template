import { randomBytes } from "node:crypto";
import type { cookies as cookiesType } from "next/headers";

export const CHARACTER_COOKIE = "oidk_char";
const NINETY_DAYS = 60 * 60 * 24 * 90;

/**
 * Cookie-based visitor identifier for the floating "character" UI widget.
 *
 * NOT hashed with ip+ua (different from roadmap_votes / survey_responses!)
 * because re-showing a dismissed widget across IP changes on the same
 * device is the expected UX. Cookie TTL matches page_views retention (90d).
 */
export async function getOrCreateCharacterCookie(
	cookieStore: Awaited<ReturnType<typeof cookiesType>>,
): Promise<{ hash: string; justCreated: boolean }> {
	const existing = cookieStore.get(CHARACTER_COOKIE)?.value;
	if (existing && /^[a-f0-9]{32}$/.test(existing)) {
		return { hash: existing, justCreated: false };
	}
	const fresh = randomBytes(16).toString("hex");
	cookieStore.set(CHARACTER_COOKIE, fresh, {
		httpOnly: true,
		secure: process.env.NODE_ENV === "production",
		sameSite: "lax",
		maxAge: NINETY_DAYS,
		path: "/",
	});
	return { hash: fresh, justCreated: true };
}

/**
 * Read-only variant: returns null when the cookie doesn't exist yet.
 * Use from GET routes where setting a cookie would be surprising.
 */
export function readCharacterCookie(
	cookieStore: Awaited<ReturnType<typeof cookiesType>>,
): string | null {
	const value = cookieStore.get(CHARACTER_COOKIE)?.value;
	if (value && /^[a-f0-9]{32}$/.test(value)) return value;
	return null;
}
