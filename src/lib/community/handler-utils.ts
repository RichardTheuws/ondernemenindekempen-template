import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { headers } from "next/headers";
/**
 * Handler-level shared helpers voor community-routes. Bundelt de boilerplate
 * die elke handler doet: origin-check, rate-limit, JSON-parse + CommunityError
 * → Response serialisatie.
 *
 * Niet-doelen: business-logic — die leeft in de individual route-handlers.
 */
import { NextResponse } from "next/server";
import { CommunityError, errorResponse } from "./errors";
import type { ForumErrorCode } from "./types";

/** Origin-guard — throws E_CSRF_INVALID_ORIGIN on fail. */
export function assertValidOrigin(request: Request): void {
	if (!isValidOrigin(request)) {
		throw new CommunityError("E_CSRF_INVALID_ORIGIN");
	}
}

/**
 * Parse the X-Forwarded-For IP, falling back to "unknown". Wraps the
 * headers() call so handlers don't await headers() themselves when they
 * only need the IP.
 */
export async function getClientIp(): Promise<string> {
	const h = await headers();
	return h.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
}

interface RateLimitOptions {
	key: string;
	limit: number;
	windowMs: number;
	code: ForumErrorCode;
}

/**
 * Centralised rate-limit check. On miss: throws a CommunityError with the
 * given code + retry-after hint. Silent on success.
 *
 * Key convention: `<endpoint>:<identity>` where identity is either a
 * userId (authenticated) or an IP (anonymous). Callers prefix by their
 * endpoint name (e.g. `threads_post:12`) to avoid bucket-collision.
 */
export function applyRateLimit({ key, limit, windowMs, code }: RateLimitOptions): void {
	const res = rateLimit(key, limit, windowMs);
	if (!res.success) {
		throw new CommunityError(code, {
			retryAfterSeconds: Math.ceil(windowMs / 1000),
		});
	}
}

/**
 * Safe JSON parse — throws E_VALIDATION_FAILED with a readable dev-detail
 * on malformed JSON. Generic so the caller gets the expected request shape
 * without an extra cast.
 */
export async function parseJson<T>(request: Request): Promise<T> {
	try {
		return (await request.json()) as T;
	} catch {
		throw new CommunityError("E_VALIDATION_FAILED", {
			detail: "Malformed JSON body",
		});
	}
}

/**
 * Serialise a CommunityError (or anything that looks like one) to a
 * NextResponse. Always sets the correct HTTP status and returns the
 * discriminated-union shape `{ ok: false, error: ApiError }`.
 *
 * Accepts `ClassifiedsError` via duck-typing (has `http` + `payload`) so the
 * classifieds-domain's 4 extra codes serialise through the same path without
 * a circular import from classifieds/ back into community/.
 *
 * Uncaught errors still get a 500 with E_SERVER_ERROR — we don't leak
 * stack-traces.
 */
export function toErrorResponse(err: unknown): NextResponse {
	// CommunityError → use its catalog-based mapping.
	if (err instanceof CommunityError) {
		const response = NextResponse.json({ ok: false, error: err.payload }, { status: err.http });
		if (err.payload.retryAfterSeconds !== undefined) {
			response.headers.set("retry-after", String(err.payload.retryAfterSeconds));
		}
		return response;
	}

	// Classifieds-error duck-check — avoids importing ClassifiedsError here
	// (would create a circular community → classifieds → community). Any
	// non-CommunityError with `http: number` + `payload: ApiError`-shape is
	// treated as a structured error.
	if (
		err !== null &&
		typeof err === "object" &&
		"http" in err &&
		"payload" in err &&
		typeof (err as { http: unknown }).http === "number"
	) {
		const e = err as { http: number; payload: { retryAfterSeconds?: number } };
		const response = NextResponse.json(
			{ ok: false, error: (err as { payload: unknown }).payload },
			{ status: e.http },
		);
		if (e.payload.retryAfterSeconds !== undefined) {
			response.headers.set("retry-after", String(e.payload.retryAfterSeconds));
		}
		return response;
	}

	// Anything else → 500 with E_SERVER_ERROR, no stack-trace leak.
	const { status, body } = errorResponse(err);
	return NextResponse.json(body, { status });
}

/**
 * Return a successful discriminated-union response. Typed so callers get
 * a type-error if they forget the `ok: true` envelope.
 */
export function successResponse<T extends Record<string, unknown>>(
	body: T,
	init?: { status?: number },
): NextResponse {
	return NextResponse.json({ ok: true, ...body }, { status: init?.status ?? 200 });
}

/** Short-hand for validation throws when a field check fails. */
export function validateField(condition: boolean, field: string, message: string): void {
	if (!condition) {
		throw new CommunityError("E_VALIDATION_FAILED", { fields: { [field]: message } });
	}
}
