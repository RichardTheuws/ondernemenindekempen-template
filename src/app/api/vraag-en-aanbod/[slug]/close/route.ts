/**
 * POST /api/vraag-en-aanbod/[slug]/close — manually close a listing.
 *
 * Idempotent: repeat calls on an already-closed listing return 200 with the
 * existing `closedAt`. Auteur of moderator. Soft-state transition only —
 * listing stays in DB with status='closed'.
 *
 * Parallel to DELETE /api/vraag-en-aanbod/[slug] (which is also a close-flow
 * via HTTP-DELETE). This endpoint is the explicit action-form under the
 * listing's slug sub-tree.
 */
import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { toListingSummary } from "@/lib/classifieds/helpers";
import type { CloseListingResponse } from "@/lib/classifieds/types";
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertValidOrigin, successResponse, toErrorResponse } from "@/lib/community/handler-utils";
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

		if (row.author_id !== user.id && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}

		if (row.status === "closed") {
			const response: CloseListingResponse = {
				ok: true,
				listing: toListingSummary(row),
				closedAt: row.closed_at ?? 0,
			};
			return successResponse(response);
		}

		const now = Math.floor(Date.now() / 1000);
		sqlite
			.prepare(
				"UPDATE classifieds_listings SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?",
			)
			.run(now, now, row.id);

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

		const response: CloseListingResponse = {
			ok: true,
			listing: toListingSummary(updated),
			closedAt: now,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
