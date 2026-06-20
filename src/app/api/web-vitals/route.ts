import { createHash } from "node:crypto";
import { isValidMetric, isValidRating, isValueInBounds, recordWebVital } from "@/lib/web-vitals";
import { type NextRequest, NextResponse } from "next/server";

// Lichte in-memory rate-limit: max 20 metrics/minuut per session_hash.
// Web Vitals stuurt typisch ≤5 per pageload, dus 20/min vangt alleen bots.
const RATE_LIMIT_MAX = 20;
const RATE_LIMIT_WINDOW_MS = 60_000;
const rateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkRateLimit(key: string): boolean {
	const now = Date.now();
	const bucket = rateBuckets.get(key);
	if (!bucket || bucket.resetAt < now) {
		rateBuckets.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
		return true;
	}
	if (bucket.count >= RATE_LIMIT_MAX) return false;
	bucket.count++;
	return true;
}

function generateSessionHash(req: NextRequest): string {
	const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const ua = req.headers.get("user-agent") ?? "";
	const date = new Date().toISOString().split("T")[0];
	return createHash("sha256").update(`${ip}|${ua}|${date}`).digest("hex").slice(0, 16);
}

function detectDeviceType(ua: string): string {
	if (/tablet|ipad/i.test(ua)) return "tablet";
	if (/mobile|android|iphone/i.test(ua)) return "mobile";
	return "desktop";
}

interface BeaconPayload {
	path?: unknown;
	metric?: unknown;
	value?: unknown;
	rating?: unknown;
}

export async function POST(req: NextRequest): Promise<NextResponse> {
	const ua = req.headers.get("user-agent") ?? "";

	// Skip kuren bots — we willen real-user-metrics, geen bot-pings
	if (/bot|crawler|spider|scanner|preview|curl|wget|python|java\//i.test(ua)) {
		return NextResponse.json({ ok: true, skipped: "bot" });
	}

	let body: BeaconPayload;
	try {
		body = (await req.json()) as BeaconPayload;
	} catch {
		return NextResponse.json({ ok: false, error: "invalid-json" }, { status: 400 });
	}

	const path = typeof body.path === "string" ? body.path : null;
	const metric = typeof body.metric === "string" ? body.metric : null;
	const value = typeof body.value === "number" ? body.value : null;
	const rating = typeof body.rating === "string" ? body.rating : null;

	if (!path || !metric || value === null || !rating) {
		return NextResponse.json({ ok: false, error: "missing-fields" }, { status: 400 });
	}
	if (!isValidMetric(metric)) {
		return NextResponse.json({ ok: false, error: "invalid-metric" }, { status: 400 });
	}
	if (!isValidRating(rating)) {
		return NextResponse.json({ ok: false, error: "invalid-rating" }, { status: 400 });
	}
	if (!isValueInBounds(metric, value)) {
		return NextResponse.json({ ok: false, error: "value-out-of-bounds" }, { status: 400 });
	}
	// path-validatie: moet beginnen met '/' en redelijke lengte hebben
	if (!path.startsWith("/") || path.length > 500) {
		return NextResponse.json({ ok: false, error: "invalid-path" }, { status: 400 });
	}

	const sessionHash = generateSessionHash(req);
	if (!checkRateLimit(sessionHash)) {
		return NextResponse.json({ ok: false, error: "rate-limited" }, { status: 429 });
	}

	recordWebVital({
		path,
		metric,
		value,
		rating,
		deviceType: detectDeviceType(ua),
		sessionHash,
	});

	return NextResponse.json({ ok: true });
}
