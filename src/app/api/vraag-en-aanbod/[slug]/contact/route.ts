/**
 * POST /api/vraag-en-aanbod/[id]/contact — start a conversation with the
 * listing author via the existing messaging infrastructure.
 *
 * Brief-05 §3.1 + Q2 (main §10): V&A is public, contact-button behind login.
 *
 * Behaviour:
 *   - Writes directly into `conversations` + `conversation_messages` tables
 *     (same shape as POST /api/berichten/conversations) rather than issuing
 *     an internal HTTP call — keeps transactions atomic and avoids a second
 *     CSRF round-trip. The classifieds-specific bits are:
 *       * subject: `"V&A: <title>"` (truncated to 200 chars)
 *       * context: JSON `{ type: 'classifieds_contact', listingId }`
 *       * first-message body includes a back-link to the listing
 *   - Rate-limit per-user: 5-20/day by trust-level (§8.5).
 *   - Author cannot contact themselves.
 *   - Listing must be published + not expired.
 *   - `contact_preferences.messaging` must be enabled (author chose it).
 *   - Bumps `classifieds_listings.contact_count` post-commit.
 */
import { ClassifiedsError } from "@/lib/classifieds/errors";
import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { CONTACT_RATE_PER_DAY } from "@/lib/classifieds/helpers";
import type { ContactAuthorRequest, ContactAuthorResponse } from "@/lib/classifieds/types";
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { notifyListingContact } from "@/lib/community/notifications";
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const { slug } = await params;
		if (!slug) throw new CommunityError("E_LISTING_NOT_FOUND");

		const now = Math.floor(Date.now() / 1000);
		const row = sqlite
			.prepare(
				`SELECT l.id, l.slug, l.title, l.author_id, l.status, l.valid_until, l.deleted_at,
				        l.contact_preferences
				   FROM classifieds_listings l WHERE l.slug = ?`,
			)
			.get(slug) as
			| {
					id: number;
					slug: string;
					title: string;
					author_id: number;
					status: string;
					valid_until: number;
					deleted_at: number | null;
					contact_preferences: string | Record<string, boolean>;
			  }
			| undefined;
		if (!row || row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.status !== "published") throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.valid_until < now) throw new CommunityError("E_LISTING_EXPIRED");
		if (row.author_id === user.id) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				detail: "cannot contact own listing",
			});
		}

		const prefs =
			typeof row.contact_preferences === "string"
				? (JSON.parse(row.contact_preferences) as Record<string, boolean>)
				: row.contact_preferences;
		if (!prefs.messaging) {
			throw new ClassifiedsError("E_CONTACT_METHOD_NOT_ALLOWED", {
				detail: "listing author disabled in-app messaging",
			});
		}

		const body = await parseJson<ContactAuthorRequest>(request);
		const message = (body.message ?? "").trim();
		validateField(message.length >= 20, "message", "Minimaal 20 tekens");
		validateField(message.length <= 2000, "message", "Maximaal 2000 tekens");

		if (body.preferredMethod && !prefs[body.preferredMethod]) {
			throw new ClassifiedsError("E_CONTACT_METHOD_NOT_ALLOWED", {
				detail: `method '${body.preferredMethod}' not allowed`,
			});
		}

		// Rate-limit per user/day.
		applyRateLimit({
			key: `listing_contact:${user.id}`,
			limit: CONTACT_RATE_PER_DAY[user.trustLevel],
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_LISTING_RATE_LIMIT",
		});

		const subject = `V&A: ${row.title.slice(0, 180)}`;
		const listingUrl = `${BASE_URL}/vraag-en-aanbod/${row.slug}`;
		const authorName = sqlite
			.prepare("SELECT name FROM profile_users WHERE id = ?")
			.get(row.author_id) as { name: string } | undefined;
		const fullBody = [
			`Hoi ${authorName?.name ?? "ondernemer"},`,
			"",
			`Ik reageer op je aanbieding "${row.title}":`,
			"",
			message,
			"",
			"---",
			`Bekijk je plaatsing: ${listingUrl}`,
		].join("\n");

		const context = { type: "classifieds_contact" as const, listingId: row.id };

		const conversationId = sqlite.transaction((): number => {
			const convRes = sqlite
				.prepare(
					`INSERT INTO conversations
					 (subject, participant_one, participant_two, is_admin_thread,
					  last_message_at, status, created_at, context)
					 VALUES (?, ?, ?, 0, ?, 'active', ?, ?)`,
				)
				.run(subject, user.id, row.author_id, now, now, JSON.stringify(context));
			const cid = Number(convRes.lastInsertRowid);

			sqlite
				.prepare(
					`INSERT INTO conversation_messages
					 (conversation_id, sender_id, body, created_at)
					 VALUES (?, ?, ?, ?)`,
				)
				.run(cid, user.id, fullBody, now);

			sqlite
				.prepare(
					"UPDATE classifieds_listings SET contact_count = contact_count + 1, updated_at = ? WHERE id = ?",
				)
				.run(now, row.id);

			return cid;
		})();

		// Post-commit notifications — failures don't roll back the message.
		notifyListingContact(row.id, user.id, row.author_id, conversationId).catch(() => {});

		const response: ContactAuthorResponse = {
			ok: true,
			conversationId,
			conversationUrl: `${BASE_URL}/profiel/berichten/${conversationId}`,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}
