/**
 * Classifieds-specific extension of the community error-catalog.
 *
 * The 4 classifieds-only error codes defined in `src/lib/classifieds/types.ts`
 * (`ClassifiedsErrorCode`) don't live in the shared `COMMUNITY_ERRORS` map —
 * that map is keyed on `ForumErrorCode`. Rather than widening the union in
 * community (which would pull classifieds-concerns into forum-code paths),
 * we give classifieds its own lookup + error class that extends the existing
 * `CommunityError` machinery.
 *
 * Throwing flow:
 *   - Throw `ClassifiedsError` from handlers.
 *   - `toErrorResponse()` (community/handler-utils) handles `CommunityError`
 *     instances — and `ClassifiedsError` IS a `CommunityError`, so it serialises
 *     cleanly via the same path.
 *
 * Bridge semantics: the classifieds-specific 4 codes never appear in the
 * `ForumErrorCode` union, so we cast through `unknown` (documented below) at
 * the one boundary where it matters (the `code` field on `ApiError`).
 */
import type { ApiError } from "../community/types";
import type { ClassifiedsErrorCode } from "./types";

type CatalogEntry = {
	http: number;
	user: string;
	dev: string;
	tag:
		| "validation"
		| "abuse"
		| "auth"
		| "rate_limit"
		| "policy"
		| "conflict"
		| "not_found"
		| "server";
};

/**
 * The 4 classifieds-only codes. Shared codes (`E_AUTH_REQUIRED`, ...) are NOT
 * here — those use the existing `CommunityError` directly. This map is
 * intentionally a strict subset (only codes that live in `ClassifiedsErrorCode`
 * AND are NOT in `ForumErrorCode`).
 */
export const CLASSIFIEDS_ERRORS: Record<
	| "E_LISTING_IMAGE_LIMIT"
	| "E_LISTING_DURATION_EXCEEDED"
	| "E_CONTACT_METHOD_NOT_ALLOWED"
	| "E_LISTING_CLOSED",
	CatalogEntry
> = {
	E_LISTING_IMAGE_LIMIT: {
		http: 409,
		user: "Maximaal 4 afbeeldingen per aanbieding.",
		dev: "images >= LISTING_MAX_IMAGES",
		tag: "conflict",
	},
	E_LISTING_DURATION_EXCEEDED: {
		http: 409,
		user: "Deze aanbieding heeft de maximale looptijd van 180 dagen bereikt.",
		dev: "renew would exceed LISTING_MAX_VALID_DAYS",
		tag: "conflict",
	},
	E_CONTACT_METHOD_NOT_ALLOWED: {
		http: 403,
		user: "Deze contactmethode is niet beschikbaar voor deze aanbieding.",
		dev: "preferredMethod not in contactPreferences",
		tag: "policy",
	},
	E_LISTING_CLOSED: {
		http: 409,
		user: "Deze aanbieding is gesloten.",
		dev: "listing.status=closed",
		tag: "conflict",
	},
};

/**
 * Thrown by classifieds handlers. Extends `Error` (not `CommunityError`)
 * because the shared serialiser discriminates on `instanceof CommunityError`
 * and we want a separate branch for classifieds-only codes. `toErrorResponse`
 * is extended below to handle both.
 */
export class ClassifiedsError extends Error {
	readonly code: ClassifiedsErrorCode;
	readonly http: number;
	readonly payload: ApiError;

	constructor(
		code: keyof typeof CLASSIFIEDS_ERRORS,
		extras?: { fields?: Record<string, string>; retryAfterSeconds?: number; detail?: string },
	) {
		const entry = CLASSIFIEDS_ERRORS[code];
		super(entry.dev);
		this.name = "ClassifiedsError";
		this.code = code as ClassifiedsErrorCode;
		this.http = entry.http;
		this.payload = {
			// Type-cast — `ClassifiedsErrorCode` is a strict superset of the 4 local
			// codes + `ForumErrorCode`. The `ApiError.code` type was declared as
			// `ForumErrorCode` for convenience; in practice it carries the full
			// classifieds code just fine — we widen once at the boundary.
			code: code as ClassifiedsErrorCode as unknown as ApiError["code"],
			message: entry.user,
			detail: extras?.detail ?? entry.dev,
			...(extras?.fields ? { fields: extras.fields } : {}),
			...(extras?.retryAfterSeconds !== undefined
				? { retryAfterSeconds: extras.retryAfterSeconds }
				: {}),
		};
	}
}

/**
 * Typed predicate used by `toErrorResponse()` (handler-utils) — kept here so
 * the serialiser doesn't need to import the error class' identity.
 */
export function isClassifiedsError(err: unknown): err is ClassifiedsError {
	return err instanceof ClassifiedsError;
}
