/**
 * Canonical error catalogue for community (forum + moderation + notifications)
 * endpoints. Each code maps to a fixed { http, user, dev, tag } tuple so the
 * handlers never free-text error strings — consistent for UI + telemetry.
 *
 * Source: PRD brief-05 §5. Codes are the union exported as `ForumErrorCode`
 * in `types.ts` — if you add here, add there too.
 */
import type { ApiError, ForumErrorCode } from "./types";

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

export const COMMUNITY_ERRORS: Record<ForumErrorCode, CatalogEntry> = {
	// VALIDATION (400/422)
	E_VALIDATION_FAILED: {
		http: 422,
		user: "Een paar velden kloppen nog niet. Kijk ze even na.",
		dev: "Field-level validation failed",
		tag: "validation",
	},
	E_TITLE_TOO_SHORT: {
		http: 422,
		user: "Je titel is wat kort — probeer minstens 6 tekens.",
		dev: "title.length < 6",
		tag: "validation",
	},
	E_BODY_TOO_SHORT: {
		http: 422,
		user: "Je bericht is nog wat kort. Deel iets meer context.",
		dev: "body.length < threshold",
		tag: "validation",
	},
	E_BODY_TOO_LONG: {
		http: 422,
		user: "Je bericht is te lang. Splits het op of kort in.",
		dev: "body > max",
		tag: "validation",
	},
	E_INVALID_EMOJI: {
		http: 422,
		user: "Die reactie is niet geldig.",
		dev: "emoji not in whitelist",
		tag: "validation",
	},
	E_ALTCHA_FAILED: {
		http: 422,
		user: "We konden niet verifiëren dat je geen bot bent. Probeer opnieuw.",
		dev: "ALTCHA proof invalid/expired",
		tag: "abuse",
	},
	E_HONEYPOT_TRIGGERED: {
		http: 422,
		user: "Er ging iets mis met je indiening.",
		dev: "Honeypot field filled",
		tag: "abuse",
	},

	// AUTH (401/403)
	E_AUTH_REQUIRED: {
		http: 401,
		user: "Log eerst in om dit te doen.",
		dev: "No valid session",
		tag: "auth",
	},
	E_ACCOUNT_SUSPENDED: {
		http: 403,
		user: "Je account is tijdelijk geblokkeerd. Neem contact op via berichten.",
		dev: "user.status=suspended",
		tag: "auth",
	},
	E_ACCOUNT_DELETED: {
		http: 403,
		user: "Dit account bestaat niet meer.",
		dev: "user.status=deleted",
		tag: "auth",
	},
	E_CSRF_INVALID_ORIGIN: {
		http: 403,
		user: "Je sessie lijkt verlopen. Laad de pagina opnieuw.",
		dev: "Origin mismatch",
		tag: "auth",
	},

	// RATE_LIMIT (429)
	E_FORUM_RATE_LIMIT: {
		http: 429,
		user: "Je hebt je dagelijks limiet bereikt. Probeer het later opnieuw.",
		dev: "per-user rate exceeded",
		tag: "rate_limit",
	},
	E_REPORT_RATE_LIMIT: {
		http: 429,
		user: "Je hebt al 5 keer vandaag gerapporteerd. Bedankt voor je waakzaamheid.",
		dev: "reports/day exceeded",
		tag: "rate_limit",
	},
	E_LISTING_RATE_LIMIT: {
		http: 429,
		user: "Je kan niet meer listings vandaag plaatsen. Morgen weer.",
		dev: "listings/day",
		tag: "rate_limit",
	},
	E_GLOBAL_BURST_LIMIT: {
		http: 429,
		user: "Rustig aan! Probeer over een minuutje opnieuw.",
		dev: "10/min global",
		tag: "rate_limit",
	},

	// POLICY (403)
	E_TRUST_LEVEL_TOO_LOW: {
		http: 403,
		user: "Deze functie komt beschikbaar naarmate je profiel completer wordt.",
		dev: "trust_level < min",
		tag: "policy",
	},
	E_POLICY_URLS_BLOCKED: {
		http: 403,
		user: "Nieuwe leden mogen nog geen externe links plaatsen. Vul eerst je profiel aan.",
		dev: "trust<1 & external URL",
		tag: "policy",
	},
	E_POLICY_COUNTRY: {
		http: 403,
		user: "Deze categorie is alleen voor Belgische (of Nederlandse) ondernemers.",
		dev: "country_scope mismatch",
		tag: "policy",
	},
	E_POLICY_ANONYMOUS_DENIED: {
		http: 403,
		user: "In deze categorie is anoniem posten niet toegestaan.",
		dev: "is_anonymous_allowed=0",
		tag: "policy",
	},
	E_POLICY_PRICE_GATE: {
		http: 403,
		user: "Listings boven €10.000 vereisen een iets meer gevestigd profiel.",
		dev: "trust<2 & price>cutoff",
		tag: "policy",
	},

	// CONFLICT (409)
	E_FORUM_DUPLICATE_THREAD: {
		http: 409,
		user: "Je hebt deze titel net gepost. Bedoel je deze thread?",
		dev: "dup title < 24h",
		tag: "conflict",
	},
	E_REACTION_ALREADY: {
		http: 409,
		user: "Je hebt al gereageerd met deze emoji.",
		dev: "unique constraint",
		tag: "conflict",
	},
	E_REPORT_DUPLICATE: {
		http: 409,
		user: "Je hebt dit al gerapporteerd.",
		dev: "UNIQUE reporter+target",
		tag: "conflict",
	},
	E_THREAD_LOCKED: {
		http: 409,
		user: "Deze thread is gesloten voor nieuwe reacties.",
		dev: "thread.is_locked",
		tag: "conflict",
	},
	E_LISTING_EXPIRED: {
		http: 409,
		user: "Deze aanbieding is verlopen.",
		dev: "listing.valid_until<now",
		tag: "conflict",
	},

	// NOT_FOUND / GONE (404/410)
	E_FORUM_THREAD_NOT_FOUND: {
		http: 404,
		user: "Deze thread bestaat niet (meer).",
		dev: "404",
		tag: "not_found",
	},
	E_FORUM_THREAD_DELETED: {
		http: 410,
		user: "Deze thread is verwijderd.",
		dev: "soft-deleted",
		tag: "not_found",
	},
	E_COMMENT_NOT_FOUND: {
		http: 404,
		user: "Die reactie kon ik niet vinden.",
		dev: "404",
		tag: "not_found",
	},
	E_LISTING_NOT_FOUND: {
		http: 404,
		user: "Deze aanbieding bestaat niet (meer).",
		dev: "404",
		tag: "not_found",
	},
	E_USER_NOT_MENTIONED: {
		http: 404,
		user: "Die gebruiker bestaat niet.",
		dev: "unknown username in mention",
		tag: "not_found",
	},
	E_CATEGORY_NOT_FOUND: {
		http: 404,
		user: "Die categorie bestaat niet.",
		dev: "404",
		tag: "not_found",
	},

	// ABUSE / SPAM
	E_FORUM_SPAM_SUSPECTED: {
		http: 202,
		user: "Je bericht wordt gecontroleerd en verschijnt na review.",
		dev: "duplicate-content burst",
		tag: "abuse",
	},
	E_CONTENT_HIDDEN_BY_MOD: {
		http: 403,
		user: "Deze inhoud is verborgen door een moderator.",
		dev: "status=hidden",
		tag: "abuse",
	},

	// SERVER
	E_SERVER_ERROR: {
		http: 500,
		user: "Er ging iets mis. Probeer opnieuw, en laat het ons weten als het blijft gebeuren.",
		dev: "Uncaught error",
		tag: "server",
	},
	E_TELEGRAM_UNAVAILABLE: {
		http: 502,
		user: "Onze Telegram-brug is even offline. Je bericht is wel opgeslagen.",
		dev: "TG API fail",
		tag: "server",
	},
	E_FTS_INDEX_UNAVAILABLE: {
		http: 503,
		user: "Zoeken is kortstondig niet beschikbaar.",
		dev: "FTS5 query failed",
		tag: "server",
	},
};

/**
 * Build an `ApiError` payload from a code. Optional overrides let callers
 * attach field-level validation errors or a retry-after hint.
 */
export function buildApiError(
	code: ForumErrorCode,
	extras?: { fields?: Record<string, string>; retryAfterSeconds?: number; detail?: string },
): ApiError {
	const entry = COMMUNITY_ERRORS[code];
	return {
		code,
		message: entry.user,
		detail: extras?.detail ?? entry.dev,
		...(extras?.fields ? { fields: extras.fields } : {}),
		...(extras?.retryAfterSeconds !== undefined
			? { retryAfterSeconds: extras.retryAfterSeconds }
			: {}),
	};
}

/**
 * Typed helper that throws a marker object; handlers catch it and serialize
 * to the right HTTP status + payload. Keeps handler-bodies linear — the
 * alternative (early returns everywhere) obscures the happy path.
 */
export class CommunityError extends Error {
	readonly code: ForumErrorCode;
	readonly http: number;
	readonly payload: ApiError;

	constructor(
		code: ForumErrorCode,
		extras?: { fields?: Record<string, string>; retryAfterSeconds?: number; detail?: string },
	) {
		const entry = COMMUNITY_ERRORS[code];
		const payload = buildApiError(code, extras);
		super(entry.dev);
		this.name = "CommunityError";
		this.code = code;
		this.http = entry.http;
		this.payload = payload;
	}
}

/**
 * Map a caught error to a NextResponse JSON envelope. Accepts CommunityError
 * directly, falls through to E_SERVER_ERROR for unknowns.
 */
export function errorResponse(err: unknown): {
	status: number;
	body: { ok: false; error: ApiError };
} {
	if (err instanceof CommunityError) {
		return { status: err.http, body: { ok: false, error: err.payload } };
	}
	const entry = COMMUNITY_ERRORS.E_SERVER_ERROR;
	return {
		status: entry.http,
		body: {
			ok: false,
			error: { code: "E_SERVER_ERROR", message: entry.user, detail: entry.dev },
		},
	};
}
