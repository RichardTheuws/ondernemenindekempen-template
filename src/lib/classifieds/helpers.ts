/**
 * Classifieds handler helpers — shared by list/detail/mutations/contact.
 *
 * Centralises DB→entity row mappers so a handler never builds a listing
 * shape by hand (contract-drift risk, see v1.18 post-mortem in shared.md).
 */
import { slugifyTitle } from "@/lib/community/markdown";
import { sqlite } from "@/lib/db";
import type {
	ClassifiedsImage,
	ClassifiedsListing,
	ClassifiedsListingSummary,
	ContactPreferences,
	ListingCountry,
	ListingStatus,
	ListingType,
} from "./types";
import { DEFAULT_CONTACT_PREFERENCES } from "./types";

/**
 * DB-row shape for `classifieds_listings`. Snake-case → typed, mirrors
 * `ThreadRow` in the forum route. Joined rows add `author_name`, `gemeente_name`,
 * `category_name` (all nullable — left joins).
 */
export type ListingRow = {
	id: number;
	slug: string;
	author_id: number;
	type: ListingType | "overflow_werk";
	category_id: number | null;
	title: string;
	description: string;
	description_html: string;
	price_cents: number | null;
	price_vat_included: number;
	currency: string;
	valid_until: number;
	gemeente_slug: string | null;
	country: ListingCountry;
	status: ListingStatus;
	contact_preferences: string | ContactPreferences;
	view_count: number;
	contact_count: number;
	report_count: number;
	created_at: number;
	updated_at: number;
	closed_at: number | null;
	deleted_at: number | null;
	// Joined:
	author_name?: string;
	gemeente_name?: string | null;
	category_name?: string | null;
};

export type ImageRow = {
	id: number;
	listing_id: number;
	path: string;
	sort_order: number;
	created_at: number;
};

/**
 * DB stores legacy `overflow_werk`; API-surface uses normalized `overflow`.
 * Boundary-map at read-time — and inverse at write-time (see `normalizeTypeForDb`).
 */
function normalizeTypeFromDb(t: ListingType | "overflow_werk"): ListingType {
	return t === "overflow_werk" ? "overflow" : t;
}

export function normalizeTypeForDb(t: ListingType): ListingType | "overflow_werk" {
	return t === "overflow" ? "overflow_werk" : t;
}

/**
 * Parse `contact_preferences` safely. DB column is `TEXT` (JSON string on
 * classic rows) but Drizzle with `mode:"json"` gives us an object directly on
 * the read path. Tolerate both — older raw inserts may still be strings.
 */
function parseContactPrefs(raw: string | ContactPreferences | null): ContactPreferences {
	if (!raw) return { ...DEFAULT_CONTACT_PREFERENCES };
	if (typeof raw === "object") {
		return {
			messaging: Boolean(raw.messaging ?? true),
			telegram: Boolean(raw.telegram ?? false),
			email: Boolean(raw.email ?? false),
			phone: Boolean(raw.phone ?? false),
		};
	}
	try {
		const parsed = JSON.parse(raw) as Partial<ContactPreferences>;
		return {
			messaging: Boolean(parsed.messaging ?? true),
			telegram: Boolean(parsed.telegram ?? false),
			email: Boolean(parsed.email ?? false),
			phone: Boolean(parsed.phone ?? false),
		};
	} catch {
		return { ...DEFAULT_CONTACT_PREFERENCES };
	}
}

function excerptFor(description: string): string {
	const plain = description.replace(/\s+/g, " ").trim();
	return plain.length > 200 ? `${plain.slice(0, 197)}…` : plain;
}

/** Fetch the hero image path (sort_order ASC, first) for a listing. */
function fetchHeroImage(listingId: number): string | null {
	const row = sqlite
		.prepare(
			"SELECT path FROM classifieds_images WHERE listing_id = ? ORDER BY sort_order ASC, id ASC LIMIT 1",
		)
		.get(listingId) as { path: string } | undefined;
	return row?.path ?? null;
}

/** Fetch all images for a listing in display-order. */
export function fetchListingImages(listingId: number): ClassifiedsImage[] {
	const rows = sqlite
		.prepare(
			"SELECT id, listing_id, path, sort_order, created_at FROM classifieds_images WHERE listing_id = ? ORDER BY sort_order ASC, id ASC",
		)
		.all(listingId) as ImageRow[];
	return rows.map((r) => ({
		id: r.id,
		listingId: r.listing_id,
		path: r.path,
		sortOrder: r.sort_order,
		createdAt: r.created_at,
	}));
}

/** Map a row (+ joined name) to the public summary shape. */
export function toListingSummary(row: ListingRow): ClassifiedsListingSummary {
	return {
		id: row.id,
		slug: row.slug,
		authorId: row.author_id,
		authorName: row.author_name ?? "",
		authorSlug: null,
		authorLogoUrl: null,
		type: normalizeTypeFromDb(row.type),
		categoryId: row.category_id,
		categoryName: row.category_name ?? null,
		title: row.title,
		excerpt: excerptFor(row.description),
		heroImagePath: fetchHeroImage(row.id),
		priceCents: row.price_cents,
		priceVatIncluded: row.price_vat_included === 1,
		currency: "EUR",
		country: row.country,
		gemeenteSlug: row.gemeente_slug,
		gemeenteName: row.gemeente_name ?? null,
		status: row.status,
		validUntil: row.valid_until,
		viewCount: row.view_count,
		contactCount: row.contact_count,
		createdAt: row.created_at,
		updatedAt: row.updated_at,
	};
}

/** Map a row to the full detail shape including images + contact-prefs. */
export function toListingFull(row: ListingRow): ClassifiedsListing {
	return {
		...toListingSummary(row),
		description: row.description,
		descriptionHtml: row.description_html,
		images: fetchListingImages(row.id),
		contactPreferences: parseContactPrefs(row.contact_preferences),
		closedAt: row.closed_at,
		deletedAt: row.deleted_at,
	};
}

/**
 * Ensure a unique slug for a listing. Slugs are globally unique (UNIQUE column
 * on `classifieds_listings.slug`) — unlike forum-threads which scope slugs
 * per-category. On collision we append `-<suffix>` until free.
 */
export function ensureUniqueListingSlug(baseTitle: string): string {
	const base = slugifyTitle(baseTitle);
	const exists = sqlite.prepare("SELECT 1 FROM classifieds_listings WHERE slug = ?");
	const hit = exists.get(base) as { 1: number } | undefined;
	if (!hit) return base;
	let suffix = 2;
	while (true) {
		const candidate = `${base}-${suffix}`;
		const collision = exists.get(candidate) as { 1: number } | undefined;
		if (!collision) return candidate;
		suffix += 1;
		if (suffix > 1000) return `${base}-${Math.floor(Date.now() / 1000)}`;
	}
}

/**
 * Describe a listing-row's "public reachability": is it live + not expired?
 * Used to decide 404 vs 410 vs 409 in detail + mutation paths.
 */
export function getListingOrThrow(idOrSlug: number | string): ListingRow {
	const query =
		typeof idOrSlug === "number"
			? "SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name FROM classifieds_listings l LEFT JOIN profile_users u ON u.id = l.author_id LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug LEFT JOIN categories cat ON cat.id = l.category_id WHERE l.id = ?"
			: "SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name FROM classifieds_listings l LEFT JOIN profile_users u ON u.id = l.author_id LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug LEFT JOIN categories cat ON cat.id = l.category_id WHERE l.slug = ?";
	const row = sqlite.prepare(query).get(idOrSlug) as ListingRow | undefined;
	if (!row) {
		throw Object.assign(new Error("not_found"), { __listingNotFound: true });
	}
	return row;
}

/** Rate-limit knobs per trust-level, matching brief-05 §8.5. */
export const LISTING_RATE_PER_DAY: Record<0 | 1 | 2 | 3, number> = {
	0: 1,
	1: 5,
	2: 10,
	3: 10,
};

export const CONTACT_RATE_PER_DAY: Record<0 | 1 | 2 | 3, number> = {
	0: 5,
	1: 10,
	2: 20,
	3: 20,
};
