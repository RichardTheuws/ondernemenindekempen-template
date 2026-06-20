/**
 * Validates Origin header to prevent CSRF attacks on public POST endpoints.
 * Returns true if the request origin matches our allowed origins.
 */
export function isValidOrigin(request: Request): boolean {
	const origin = request.headers.get("origin");
	const referer = request.headers.get("referer");

	// Allow requests without Origin (e.g. curl, server-to-server) —
	// these are not browser CSRF attacks
	if (!origin && !referer) return true;

	const allowed = ["https://www.ondernemenindekempen.nl", "https://ondernemenindekempen.nl"];

	// In development, also allow localhost
	if (process.env.NODE_ENV === "development") {
		allowed.push("http://localhost:3000", "http://localhost:3004");
	}

	if (origin && allowed.some((a) => origin.startsWith(a))) return true;
	if (referer && allowed.some((a) => referer.startsWith(a))) return true;

	return false;
}
