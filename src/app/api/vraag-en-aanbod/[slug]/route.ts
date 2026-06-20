import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { type ListingRow, toListingFull, toListingSummary } from "@/lib/classifieds/helpers";
import type {
	ClassifiedsListingSummary,
	ListingDetailResponse,
	UpdateListingRequest,
	UpdateListingResponse,
} from "@/lib/classifieds/types";
/**
 * GET    /api/vraag-en-aanbod/[slug]  — publieke detail + related
 * PATCH  /api/vraag-en-aanbod/[slug]  — auteur/mod edit
 * DELETE /api/vraag-en-aanbod/[slug]  — soft-close (status='closed')
 *
 * Slug is de publieke identifier. Voor mutations accepteert de brief
 * óók /[id]/... paden (renew/close/images/contact); deze handler werkt op de
 * slug voor de CRUD-path terwijl [id]/ paden de numerieke ID gebruiken.
 */
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import {
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown } from "@/lib/community/markdown";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const EDIT_WINDOW_SECONDS = 15 * 60;
const RELATED_LIMIT = 4;

function fetchBySlug(slug: string): ListingRow | undefined {
	return sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE l.slug = ?`,
		)
		.get(slug) as ListingRow | undefined;
}

function fetchById(id: number): ListingRow | undefined {
	return sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE l.id = ?`,
		)
		.get(id) as ListingRow | undefined;
}

// --- GET -----------------------------------------------------------------

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		await assertClassifiedsEnabled();
		const { slug } = await params;
		const row = fetchBySlug(slug);
		if (!row) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");
		// Hidden / closed / expired listings get 404 from public reads (UX: they
		// simply don't exist). Auteurs / mods would see via admin-UI.
		if (row.status !== "published") {
			throw new CommunityError("E_LISTING_NOT_FOUND");
		}

		const listing = toListingFull(row);

		// Related: same category or same author, excluding this listing, published + not expired.
		const now = Math.floor(Date.now() / 1000);
		const relatedRows = sqlite
			.prepare(
				`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
				   FROM classifieds_listings l
				   LEFT JOIN profile_users u ON u.id = l.author_id
				   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
				   LEFT JOIN categories cat ON cat.id = l.category_id
				  WHERE l.id != ?
				    AND l.status = 'published' AND l.deleted_at IS NULL
				    AND l.valid_until > ?
				    AND (l.category_id = ? OR l.author_id = ?)
				  ORDER BY l.created_at DESC
				  LIMIT ?`,
			)
			.all(row.id, now, row.category_id ?? -1, row.author_id, RELATED_LIMIT) as ListingRow[];
		const related: ClassifiedsListingSummary[] = relatedRows.map(toListingSummary);

		// Per-user permission flags.
		const session = await validateProfileSession();
		let canEdit = false;
		let canClose = false;
		let canRenew = false;
		if (session) {
			const u = sqlite
				.prepare("SELECT is_moderator FROM profile_users WHERE id = ?")
				.get(session.id) as { is_moderator: number } | undefined;
			const isMod = u?.is_moderator === 1;
			const isAuthor = row.author_id === session.id;
			const withinWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
			canEdit = (isAuthor && withinWindow) || isMod;
			canClose = isAuthor || isMod;
			canRenew = isAuthor || isMod;
		}

		const body: ListingDetailResponse = { listing, related, canEdit, canClose, canRenew };
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- PATCH ---------------------------------------------------------------

export async function PATCH(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const { slug } = await params;
		const row = fetchBySlug(slug);
		if (!row) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");

		// Edit window: author may edit 15 min after create; mods anytime.
		const now = Math.floor(Date.now() / 1000);
		const isAuthor = row.author_id === user.id;
		const withinWindow = now - row.created_at <= EDIT_WINDOW_SECONDS;
		if (!(isAuthor && withinWindow) && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW", {
				detail: "outside edit window; not a moderator",
			});
		}
		if (row.status === "closed") throw new CommunityError("E_LISTING_EXPIRED");
		if (row.status === "expired") throw new CommunityError("E_LISTING_EXPIRED");

		const payload = await parseJson<UpdateListingRequest>(request);

		const updates: string[] = [];
		const values: (string | number | null)[] = [];

		if (payload.title !== undefined) {
			const t = payload.title.trim();
			validateField(t.length >= 6 && t.length <= 120, "title", "Titel 6-120 tekens");
			updates.push("title = ?");
			values.push(t);
		}
		if (payload.description !== undefined) {
			const d = payload.description.trim();
			if (d.length < 20) throw new CommunityError("E_BODY_TOO_SHORT");
			if (d.length > 10000) throw new CommunityError("E_BODY_TOO_LONG");
			const rendered = renderBodyMarkdown(d);
			updates.push("description = ?", "description_html = ?");
			values.push(d, rendered.html);
		}
		if (payload.priceCents !== undefined) {
			updates.push("price_cents = ?");
			values.push(payload.priceCents === null ? null : payload.priceCents);
		}
		if (payload.priceVatIncluded !== undefined) {
			updates.push("price_vat_included = ?");
			values.push(payload.priceVatIncluded ? 1 : 0);
		}
		if (payload.categoryId !== undefined) {
			updates.push("category_id = ?");
			values.push(payload.categoryId);
		}
		if (payload.gemeenteSlug !== undefined) {
			updates.push("gemeente_slug = ?");
			values.push(payload.gemeenteSlug);
		}
		if (payload.contactPreferences !== undefined) {
			updates.push("contact_preferences = ?");
			values.push(JSON.stringify(payload.contactPreferences));
		}
		if (updates.length === 0) {
			throw new CommunityError("E_VALIDATION_FAILED", { detail: "No fields to update" });
		}
		updates.push("updated_at = ?");
		values.push(now);

		sqlite
			.prepare(`UPDATE classifieds_listings SET ${updates.join(", ")} WHERE id = ?`)
			.run(...values, row.id);

		const updated = fetchById(row.id);
		if (!updated) throw new CommunityError("E_LISTING_NOT_FOUND");
		const response: UpdateListingResponse = {
			ok: true,
			listing: toListingFull(updated),
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- DELETE (soft-close) ------------------------------------------------

export async function DELETE(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const { slug } = await params;
		const row = fetchBySlug(slug);
		if (!row) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");

		const isAuthor = row.author_id === user.id;
		if (!isAuthor && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}

		// Soft-close = status='closed'. A separate soft-delete path (deleted_at)
		// exists for GDPR flows — here we close so the author can still see it
		// in their "my listings" area.
		if (row.status === "closed") {
			// Idempotent: already closed.
			return successResponse({ listing: toListingSummary(row), closedAt: row.closed_at ?? 0 });
		}
		const now = Math.floor(Date.now() / 1000);
		sqlite
			.prepare(
				"UPDATE classifieds_listings SET status = 'closed', closed_at = ?, updated_at = ? WHERE id = ?",
			)
			.run(now, now, row.id);

		const updated = fetchById(row.id);
		if (!updated) throw new CommunityError("E_LISTING_NOT_FOUND");
		return successResponse({
			listing: toListingSummary(updated),
			closedAt: now,
		});
	} catch (err) {
		return toErrorResponse(err);
	}
}
