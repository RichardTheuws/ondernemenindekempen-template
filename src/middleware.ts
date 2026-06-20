import { type NextRequest, NextResponse } from "next/server";

// Session tokens are generated with randomBytes(32).toString("hex") → 64 hex chars
const SESSION_TOKEN_LENGTH = 64;
const HEX_PATTERN = /^[0-9a-f]+$/;

/**
 * Validate session token format (defense-in-depth).
 * Full DB validation happens server-side in validateSession() / validateProfileSession().
 * This catches obviously invalid/tampered tokens at the edge.
 */
function isValidTokenFormat(token: string): boolean {
	return token.length === SESSION_TOKEN_LENGTH && HEX_PATTERN.test(token);
}

/**
 * Clear an invalid session cookie and redirect to login.
 */
function clearCookieAndRedirect(
	request: NextRequest,
	cookieName: string,
	loginPath: string,
): NextResponse {
	const loginUrl = new URL(loginPath, request.url);
	const response = NextResponse.redirect(loginUrl);
	response.cookies.set(cookieName, "", {
		httpOnly: true,
		secure: true,
		sameSite: "lax",
		path: "/",
		maxAge: 0,
	});
	return response;
}

export function middleware(request: NextRequest) {
	const { pathname } = request.nextUrl;

	// Admin routes — skip login and password reset pages
	if (pathname.startsWith("/admin")) {
		if (pathname === "/admin/login" || pathname.startsWith("/admin/wachtwoord-vergeten")) {
			return NextResponse.next();
		}

		const session = request.cookies.get("admin_session");
		if (!session?.value) {
			const loginUrl = new URL("/admin/login", request.url);
			return NextResponse.redirect(loginUrl);
		}

		// Validate token format — reject obviously invalid/tampered tokens
		if (!isValidTokenFormat(session.value)) {
			return clearCookieAndRedirect(request, "admin_session", "/admin/login");
		}

		return NextResponse.next();
	}

	// Profile routes — skip login page
	if (pathname.startsWith("/profiel")) {
		if (pathname === "/profiel/login" || pathname.startsWith("/profiel/wachtwoord-vergeten")) {
			return NextResponse.next();
		}

		const session = request.cookies.get("profile_session");
		if (!session?.value) {
			const loginUrl = new URL("/profiel/login", request.url);
			return NextResponse.redirect(loginUrl);
		}

		// Validate token format — reject obviously invalid/tampered tokens
		if (!isValidTokenFormat(session.value)) {
			return clearCookieAndRedirect(request, "profile_session", "/profiel/login");
		}

		return NextResponse.next();
	}

	return NextResponse.next();
}

export const config = {
	matcher: ["/admin/:path*", "/profiel/:path*"],
};
