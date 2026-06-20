/**
 * OIDK Classifieds (Vraag & aanbod) — single source of truth for the listing
 * + image + contact-handoff API surface.
 *
 * This file IS the contract. Both the API route handlers in
 * `src/app/api/vraag-en-aanbod/**` and the React components in
 * `src/app/(public)/vraag-en-aanbod/**` import from here. Never fork a local
 * type in a handler or component — see v1.18 API/UI drift lessons in shared.md.
 *
 * Depends on `../community/types` for shared primitives (Country, Pagination,
 * ApiResult, ApiError).
 *
 * Conventions match community/types.ts:
 * - Dates as **unix seconds (number)** on the wire.
 * - IDs as `number`, slugs as `string`.
 * - `field?: T | null` = nullable on DB side; `field?: T` = optional on input.
 */

import type { ApiResult, Country, ForumErrorCode, Pagination } from "../community/types";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

/**
 * De 5 types van een listing. Bron: brief-05 §1.7 CHECK-constraint op
 * `classifieds_listings.type`.
 *
 * - `aanbod`: ondernemer biedt iets aan (product, voorraad, dienst)
 * - `vraag`: ondernemer zoekt iets (leverancier, partner, product)
 * - `samenwerking`: partnerschap, joint venture, co-creatie
 * - `overstock`: seizoensoverschot, near-expiry, verkoopsnelheid
 * - `overflow`: werk-overflow ("ik heb meer orders dan capaciteit, wie springt in")
 *
 * @note Brief-05 gebruikt `overflow_werk` als DB-key; we normaliseren naar
 * `overflow` in types/UI — bij DB-migratie mappen op `overflow_werk`.
 */
export const LISTING_TYPES = ["aanbod", "vraag", "samenwerking", "overstock", "overflow"] as const;
export type ListingType = (typeof LISTING_TYPES)[number];

/** UI-labels per listing-type — getoond in filter-chips en card-headers. */
export const LISTING_TYPE_LABELS: Record<ListingType, string> = {
	aanbod: "Aanbod",
	vraag: "Vraag",
	samenwerking: "Samenwerking",
	overstock: "Overstock",
	overflow: "Overflow-werk",
};

/**
 * Tailwind-accent-kleuren per listing-type. Zacht oker (#D4A574) is de
 * classifieds-hoofdaccent (brief-04 §4.2), gedifferentieerd per type.
 */
export const LISTING_TYPE_STYLES: Record<ListingType, string> = {
	aanbod: "bg-emerald-50 text-emerald-800 border-emerald-200",
	vraag: "bg-[#0C7ABF]/10 text-[#0C7ABF] border-[#0C7ABF]/20",
	samenwerking: "bg-violet-50 text-violet-800 border-violet-200",
	overstock: "bg-amber-50 text-amber-800 border-amber-200",
	overflow: "bg-rose-50 text-rose-800 border-rose-200",
};

/**
 * Listing lifecycle. Brief-05 §1.7 + state machine §6.3.
 * - `draft`: alleen auteur ziet
 * - `published`: live, indexed, searchable
 * - `under_review`: 2+ reports → mod-queue
 * - `hidden`: mod-actie, niet zichtbaar in lijsten
 * - `expired`: `valid_until < now`, niet-verlengd
 * - `closed`: auteur heeft handmatig gesloten
 */
export const LISTING_STATUSES = [
	"draft",
	"published",
	"under_review",
	"hidden",
	"expired",
	"closed",
] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

/** UI-labels per listing-status. */
export const LISTING_STATUS_LABELS: Record<ListingStatus, string> = {
	draft: "Concept",
	published: "Actief",
	under_review: "Onder review",
	hidden: "Verborgen",
	expired: "Verlopen",
	closed: "Gesloten",
};

/** Tailwind class-fragments per listing-status. */
export const LISTING_STATUS_STYLES: Record<ListingStatus, string> = {
	draft: "bg-gray-100 text-gray-700 border-gray-200",
	published: "bg-emerald-50 text-emerald-800 border-emerald-200",
	under_review: "bg-amber-50 text-amber-800 border-amber-200",
	hidden: "bg-slate-200 text-slate-700 border-slate-300",
	expired: "bg-gray-100 text-gray-600 border-gray-200",
	closed: "bg-slate-100 text-slate-700 border-slate-300",
};

/**
 * Country-scope voor V&A. Alleen `nl` of `be` — een listing MOET een land
 * hebben, in tegenstelling tot forum-threads (waar `null` mag voor legacy).
 * Dit spiegelt de CHECK-constraint in brief-05 §1.7.
 */
export const LISTING_COUNTRIES = ["nl", "be"] as const satisfies readonly Country[];
export type ListingCountry = (typeof LISTING_COUNTRIES)[number];

/**
 * Contact-methodes die een auteur kan toestaan. `messaging` is default-ON
 * (gebruikt bestaande OIDK-berichten-infrastructuur). `telegram` vereist
 * dat auteur Telegram gekoppeld heeft.
 */
export const LISTING_CONTACT_METHODS = ["messaging", "telegram", "email", "phone"] as const;
export type ListingContactMethod = (typeof LISTING_CONTACT_METHODS)[number];

/** UI-labels per contact-methode. */
export const LISTING_CONTACT_METHOD_LABELS: Record<ListingContactMethod, string> = {
	messaging: "Via OIDK-berichten",
	telegram: "Via Telegram",
	email: "Per e-mail",
	phone: "Telefonisch",
};

/** Default valid-duration in dagen bij nieuwe listing (brief-05 §1.7). */
export const LISTING_DEFAULT_VALID_DAYS = 30 as const;

/** Max valid-duration totaal (inclusief renewals) in dagen. */
export const LISTING_MAX_VALID_DAYS = 180 as const;

/**
 * Prijs-grens (centen) waarboven trust-level ≥ 2 vereist is. Brief-05 §2.3
 * noemt €10.000 als anti-scam gate.
 */
export const LISTING_PRICE_TRUST_GATE_CENTS = 1_000_000 as const;

/** Sort-opties voor list-view. */
export const LISTING_SORT_OPTIONS = ["newest", "ending_soon", "price_asc", "price_desc"] as const;
export type ListingSort = (typeof LISTING_SORT_OPTIONS)[number];

/** UI-labels voor sort-dropdown. */
export const LISTING_SORT_LABELS: Record<ListingSort, string> = {
	newest: "Nieuwste eerst",
	ending_soon: "Verloopt binnenkort",
	price_asc: "Prijs oplopend",
	price_desc: "Prijs aflopend",
};

// ---------------------------------------------------------------------------
// Entity shapes
// ---------------------------------------------------------------------------

/** Contact-voorkeuren JSON uit `classifieds_listings.contact_preferences`. */
export interface ContactPreferences {
	messaging: boolean;
	telegram: boolean;
	email: boolean;
	phone: boolean;
}

/** Default contact-preferences bij nieuwe listing (brief-05 §1.7). */
export const DEFAULT_CONTACT_PREFERENCES: ContactPreferences = {
	messaging: true,
	telegram: false,
	email: false,
	phone: false,
};

/** Image-rij (classifieds_images). Path is relatief vanaf /data/oidk-uploads. */
export interface ClassifiedsImage {
	id: number;
	listingId: number;
	/** Relatief pad, bv. "classifieds/42/abc123.webp". Serve via /api/uploads. */
	path: string;
	sortOrder: number;
	createdAt: number;
}

/**
 * Summary-view van een listing voor lijsten en search-results.
 * Geen `descriptionHtml`, geen full image-array — alleen hero-image path.
 */
export interface ClassifiedsListingSummary {
	id: number;
	slug: string;
	authorId: number;
	authorName: string;
	authorSlug?: string | null;
	authorLogoUrl?: string | null;
	type: ListingType;
	categoryId?: number | null;
	categoryName?: string | null;
	title: string;
	/** Eerste ~200 chars van description, plain text. */
	excerpt: string;
	/** Hero-image (eerste image, sort_order=0). Null als listing geen images. */
	heroImagePath?: string | null;
	priceCents?: number | null;
	priceVatIncluded: boolean;
	/** ISO currency, altijd "EUR" in v1. */
	currency: "EUR";
	country: ListingCountry;
	gemeenteSlug?: string | null;
	gemeenteName?: string | null;
	status: ListingStatus;
	/** Unix seconds. Listings worden verborgen als dit < now en status='published'. */
	validUntil: number;
	viewCount: number;
	contactCount: number;
	createdAt: number;
	updatedAt: number;
}

/** Volledige listing-entity met sanitised HTML + alle images. */
export interface ClassifiedsListing extends ClassifiedsListingSummary {
	description: string;
	descriptionHtml: string;
	images: ClassifiedsImage[];
	contactPreferences: ContactPreferences;
	closedAt?: number | null;
	deletedAt?: number | null;
}

// ---------------------------------------------------------------------------
// Filter & sort params
// ---------------------------------------------------------------------------

/**
 * Query-params voor `GET /api/vraag-en-aanbod`. Alle velden optioneel;
 * ongeveer 1:1 overeenkomstig brief-05 §2.3.
 */
export interface ListingsListParams {
	type?: ListingType;
	categoryId?: number;
	/** Gemeente-slug, bijv. "bergeijk". */
	gemeente?: string;
	country?: ListingCountry;
	/** Prijsfilter in centen. */
	priceMin?: number;
	priceMax?: number;
	/** Free-text search query (FTS5). */
	q?: string;
	sort?: ListingSort;
	page?: number;
	/** Default 20, max 50. */
	perPage?: number;
}

/** Facet-aggregaties voor filter-side-panel. */
export interface ListingFacets {
	types: Record<ListingType, number>;
	countries: Record<ListingCountry, number>;
	categories: Array<{ id: number; name: string; count: number }>;
	gemeenten: Array<{ slug: string; name: string; count: number }>;
}

// ---------------------------------------------------------------------------
// API Request/Response shapes
// ---------------------------------------------------------------------------

/**
 * GET /api/vraag-en-aanbod
 * Publiek leesbaar, dynamic (filters + facets per request).
 */
export interface ListingsListResponse {
	listings: ClassifiedsListingSummary[];
	pagination: Pagination;
	facets: ListingFacets;
}

/**
 * GET /api/vraag-en-aanbod/[slug]
 * Publiek leesbaar; contact-knop achter login-gate (zie CTA-staat in UI).
 */
export interface ListingDetailResponse {
	listing: ClassifiedsListing;
	/** Gerelateerde listings van zelfde auteur of zelfde categorie. */
	related: ClassifiedsListingSummary[];
	/** Kan current user deze listing bewerken? (auteur of admin). */
	canEdit: boolean;
	canClose: boolean;
	canRenew: boolean;
}

/** POST /api/vraag-en-aanbod — create nieuwe listing. */
export interface CreateListingRequest {
	type: ListingType;
	categoryId?: number;
	/** 6-120 chars. */
	title: string;
	/** Markdown, 20-10000 chars. */
	description: string;
	/** Prijs in centen. Null of undefined = "op aanvraag". */
	priceCents?: number;
	/** True = prijs is incl. BTW. Default false. */
	priceVatIncluded?: boolean;
	/** 1-180, default 30. */
	validUntilDays?: number;
	gemeenteSlug?: string;
	country: ListingCountry;
	contactPreferences: ContactPreferences;
	/** Verplicht voor trust-level 0 users. */
	altchaSolution?: string;
	/** Post ook naar Telegram (opt-in, trust >= 2). */
	telegramCrosspost?: boolean;
	/** Honeypot. */
	websiteUrl?: string;
}

export type CreateListingResponse = ApiResult<{
	listingId: number;
	slug: string;
	status: Extract<ListingStatus, "published" | "under_review">;
	url: string;
}>;

/** PATCH /api/vraag-en-aanbod/[id] — auteur 15-min window of mod/admin. */
export interface UpdateListingRequest {
	title?: string;
	description?: string;
	priceCents?: number | null;
	priceVatIncluded?: boolean;
	categoryId?: number | null;
	gemeenteSlug?: string | null;
	contactPreferences?: ContactPreferences;
}

export type UpdateListingResponse = ApiResult<{
	listing: ClassifiedsListing;
}>;

/**
 * POST /api/vraag-en-aanbod/[id]/renew
 * Verleng `valid_until` met N dagen. Respecteert max-180-dagen-totaal-sinds-created_at.
 */
export interface RenewListingRequest {
	/** Aantal dagen vanaf nu. Default 30, max zodat totaal nooit > 180. */
	days?: number;
}

export type RenewListingResponse = ApiResult<{
	listing: ClassifiedsListingSummary;
	/** Nieuwe valid_until in unix seconds. */
	validUntil: number;
}>;

/** POST /api/vraag-en-aanbod/[id]/close — handmatig sluiten door auteur. */
export type CloseListingResponse = ApiResult<{
	listing: ClassifiedsListingSummary;
	closedAt: number;
}>;

/**
 * POST /api/vraag-en-aanbod/[id]/images
 * Multipart upload, 1-4 images per listing totaal, max 5MB per image,
 * verwerkt via bestaande image-processing pipeline → WebP in oidk-uploads volume.
 */
export type UploadImageResponse = ApiResult<{
	image: ClassifiedsImage;
	/** Totaal aantal images na deze upload. */
	totalImages: number;
}>;

/**
 * POST /api/vraag-en-aanbod/[id]/contact
 * Start een conversation met listing-auteur via bestaande messaging-infra.
 * Subject auto-generated "[V&A] <title>", listing-ref opgeslagen in
 * `conversations.context` JSON (brief-05 §3.1).
 */
export interface ContactAuthorRequest {
	/** 20-2000 chars. Eerste bericht body. */
	message: string;
	/** Welk kanaal wil deze contact-poging gebruiken? Alleen methodes die de
	 * listing-auteur heeft toegestaan (contactPreferences) zijn geldig. */
	preferredMethod?: ListingContactMethod;
}

export type ContactAuthorResponse = ApiResult<{
	conversationId: number;
	/** URL naar de conversatie in het messaging-scherm. */
	conversationUrl: string;
}>;

// ---------------------------------------------------------------------------
// Error codes
// ---------------------------------------------------------------------------

/**
 * Subset van `ForumErrorCode` die classifieds-endpoints kunnen retourneren,
 * plus classifieds-specifieke toevoegingen. We hergebruiken de community-set
 * waar mogelijk — 1 error-catalog per domein-cluster was les uit shared.md.
 *
 * @note Classifieds-specifieke codes:
 * - `E_LISTING_IMAGE_LIMIT`: max 4 images overschreden
 * - `E_LISTING_DURATION_EXCEEDED`: renew zou > 180d totaal maken
 * - `E_CONTACT_METHOD_NOT_ALLOWED`: gebruiker koos methode die auteur niet toestaat
 * - `E_LISTING_CLOSED`: listing is al gesloten, actie niet toegestaan
 */
export type ClassifiedsErrorCode =
	| ForumErrorCode
	| "E_LISTING_IMAGE_LIMIT"
	| "E_LISTING_DURATION_EXCEEDED"
	| "E_CONTACT_METHOD_NOT_ALLOWED"
	| "E_LISTING_CLOSED";

// ---------------------------------------------------------------------------
// Utility helpers
// ---------------------------------------------------------------------------

/**
 * Sort listings voor list-view. `expired` + `closed` altijd onderaan.
 * Analogie met `sortThreads()` uit community: push-terminal-states omlaag.
 */
export function sortListings(
	listings: ClassifiedsListingSummary[],
	sort: ListingSort = "newest",
): ClassifiedsListingSummary[] {
	const TERMINAL: Partial<Record<ListingStatus, number>> = {
		expired: 1,
		closed: 2,
		hidden: 3,
	};
	const compare = (a: ClassifiedsListingSummary, b: ClassifiedsListingSummary): number => {
		const aTerm = TERMINAL[a.status] ?? 0;
		const bTerm = TERMINAL[b.status] ?? 0;
		if (aTerm !== bTerm) return aTerm - bTerm;
		switch (sort) {
			case "ending_soon":
				return a.validUntil - b.validUntil;
			case "price_asc":
				return (
					(a.priceCents ?? Number.POSITIVE_INFINITY) - (b.priceCents ?? Number.POSITIVE_INFINITY)
				);
			case "price_desc":
				return (
					(b.priceCents ?? Number.NEGATIVE_INFINITY) - (a.priceCents ?? Number.NEGATIVE_INFINITY)
				);
			default:
				return b.createdAt - a.createdAt;
		}
	};
	return [...listings].sort(compare);
}

/**
 * True als listing in publieke lijsten getoond mag worden.
 * Verbergt `draft`, `under_review`, `hidden`, `closed`, en verlopen listings.
 */
export function isListingPublic(
	listing: Pick<ClassifiedsListingSummary, "status" | "validUntil">,
	now: number = Math.floor(Date.now() / 1000),
): boolean {
	if (listing.status !== "published") return false;
	return listing.validUntil > now;
}

/**
 * Format price in cents naar NL-formaat met EUR-symbool.
 * `null` prijs → "Op aanvraag". Exclusief BTW-suffix wordt hier niet toegevoegd —
 * UI doet dat op basis van `priceVatIncluded`.
 */
export function formatPrice(priceCents: number | null | undefined): string {
	if (priceCents == null) return "Op aanvraag";
	const euros = priceCents / 100;
	return new Intl.NumberFormat("nl-NL", {
		style: "currency",
		currency: "EUR",
		minimumFractionDigits: euros % 1 === 0 ? 0 : 2,
	}).format(euros);
}

/**
 * True als een user met given trust-level een listing met given prijs mag
 * aanmaken. €10K+ listings vereisen trust-level ≥ 2 (anti-scam, brief-05 §2.3).
 */
export function canCreateListingAtPrice(
	priceCents: number | null | undefined,
	trustLevel: number,
): boolean {
	if (priceCents == null) return true;
	if (priceCents < LISTING_PRICE_TRUST_GATE_CENTS) return true;
	return trustLevel >= 2;
}

/**
 * Bereken nieuwe valid_until-timestamp bij renew, gecapt op
 * createdAt + LISTING_MAX_VALID_DAYS (180d, zie brief-05 §4.3).
 *
 * Returns null als de cap bereikt is en renew niet mag.
 */
export function computeRenewalValidUntil(
	createdAt: number,
	currentValidUntil: number,
	requestedDays: number,
	now: number = Math.floor(Date.now() / 1000),
): number | null {
	const maxValidUntil = createdAt + LISTING_MAX_VALID_DAYS * 86400;
	if (currentValidUntil >= maxValidUntil) return null;
	const base = Math.max(currentValidUntil, now);
	const proposed = base + requestedDays * 86400;
	return Math.min(proposed, maxValidUntil);
}
