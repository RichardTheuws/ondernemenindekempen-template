/**
 * POST /api/vraag-en-aanbod/[id]/renew — verleng valid_until met N dagen.
 *
 * Brief-05 §4.3: max 180 dagen totaal vanaf `created_at`. `computeRenewalValidUntil`
 * uit types.ts is het canonical clamp-algorithme (kan null retourneren als de cap
 * is bereikt → 409 E_LISTING_DURATION_EXCEEDED).
 *
 * Auth: auteur of moderator. Closed listings worden NIET heropend via dit pad —
 * de user moet een nieuwe listing aanmaken (consistent met state-machine §6.3).
 * Expired listings MOGEN via dit pad naar published worden gezet.
 */
import { ClassifiedsError } from "@/lib/classifieds/errors";
import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { toListingSummary } from "@/lib/classifieds/helpers";
import type { RenewListingRequest, RenewListingResponse } from "@/lib/classifieds/types";
import { LISTING_DEFAULT_VALID_DAYS, computeRenewalValidUntil } from "@/lib/classifieds/types";
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import {
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
} from "@/lib/community/handler-utils";
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const { slug } = await params;
		if (!slug) throw new CommunityError("E_LISTING_NOT_FOUND");

		const row = sqlite
			.prepare(
				`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
				   FROM classifieds_listings l
				   LEFT JOIN profile_users u ON u.id = l.author_id
				   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
				   LEFT JOIN categories cat ON cat.id = l.category_id
				  WHERE l.slug = ?`,
			)
			.get(slug) as Parameters<typeof toListingSummary>[0] | undefined;
		if (!row) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.status === "closed") {
			throw new ClassifiedsError("E_LISTING_CLOSED");
		}

		if (row.author_id !== user.id && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}

		const body = await parseJson<RenewListingRequest>(request).catch(
			() => ({}) as RenewListingRequest,
		);
		const days = Math.max(1, Math.min(180, Math.floor(body.days ?? LISTING_DEFAULT_VALID_DAYS)));

		const newValidUntil = computeRenewalValidUntil(row.created_at, row.valid_until, days);
		if (newValidUntil === null) {
			throw new ClassifiedsError("E_LISTING_DURATION_EXCEEDED");
		}

		const now = Math.floor(Date.now() / 1000);
		sqlite
			.prepare(
				"UPDATE classifieds_listings SET valid_until = ?, status = 'published', updated_at = ? WHERE id = ?",
			)
			.run(newValidUntil, now, row.id);

		// Also reset the expiry-notification flag so the next cron pass can
		// re-issue warnings if this renewal ends up expiring too.
		try {
			sqlite
				.prepare("UPDATE classifieds_listings SET expiry_notification_sent = 0 WHERE id = ?")
				.run(row.id);
		} catch {
			// Column may not exist yet in very old DB; safe to ignore (cron idempotent).
		}

		const updated = sqlite
			.prepare(
				`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
				   FROM classifieds_listings l
				   LEFT JOIN profile_users u ON u.id = l.author_id
				   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
				   LEFT JOIN categories cat ON cat.id = l.category_id
				  WHERE l.id = ?`,
			)
			.get(row.id) as Parameters<typeof toListingSummary>[0];

		const response: RenewListingResponse = {
			ok: true,
			listing: toListingSummary(updated),
			validUntil: newValidUntil,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
