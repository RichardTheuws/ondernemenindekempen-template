import { confirmClaim, peekReconfirmationDraft } from "@/lib/claim-reconfirmation";
import { BASE_URL, escapeHtml, htmlPage, invalidOrExpired } from "@/lib/herziening-pages";
import { createProfileSession } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { type NextRequest, NextResponse } from "next/server";

// GET — toont bevestigings-pagina. Géén state-change (anti-scanner pattern).
export async function GET(request: NextRequest): Promise<NextResponse> {
	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`herziening-peek:${ip}`, 30, 60_000);
	if (!success) {
		return htmlPage(
			"Te veel verzoeken",
			`<div class="icon">⏳</div><h1 class="center">Te veel verzoeken</h1><p class="center">Probeer het over een minuut opnieuw.</p>`,
			429,
		);
	}

	const token = request.nextUrl.searchParams.get("token");
	if (!token) return invalidOrExpired();

	const draft = peekReconfirmationDraft(token);
	if (!draft) return invalidOrExpired();

	const safeName = escapeHtml(draft.businessName);
	const safeToken = escapeHtml(token);

	return htmlPage(
		"Profiel bevestigen",
		`<h1>Profiel bevestigen</h1>
		 <p>Je staat op het punt om je beheer over dit profiel te bevestigen:</p>
		 <div class="biz-card">
		   <div class="biz-name">${safeName}</div>
		 </div>
		 <p>Klik hieronder om te bevestigen. Je wordt daarna direct ingelogd zodat je je profiel kunt bewerken.</p>
		 <form method="POST" action="/api/profiel/herziening/bevestigen">
		   <input type="hidden" name="token" value="${safeToken}">
		   <button type="submit" class="btn">Ja, ik beheer dit profiel</button>
		   <a href="${BASE_URL}/api/profiel/herziening/intrekken?token=${safeToken}" class="btn-secondary">Toch intrekken</a>
		 </form>
		 <p class="footer">Vragen? Mail naar <a href="mailto:privacy@ondernemenindekempen.nl">privacy@ondernemenindekempen.nl</a></p>`,
	);
}

// POST — voert de daadwerkelijke bevestiging uit.
export async function POST(request: NextRequest): Promise<NextResponse> {
	if (!isValidOrigin(request)) {
		return htmlPage(
			"Verzoek geweigerd",
			`<div class="icon">⚠️</div><h1 class="center">Verzoek geweigerd</h1><p class="center">Open de link direct in je browser en probeer het opnieuw.</p>`,
			403,
		);
	}

	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`herziening-confirm:${ip}`, 10, 60_000);
	if (!success) {
		return htmlPage(
			"Te veel verzoeken",
			`<div class="icon">⏳</div><h1 class="center">Te veel verzoeken</h1><p class="center">Probeer het over een minuut opnieuw.</p>`,
			429,
		);
	}

	const formData = await request.formData();
	const token = formData.get("token");
	if (typeof token !== "string" || !token) return invalidOrExpired();

	const result = confirmClaim(token);
	if (!result.success || !result.claimantId) {
		return invalidOrExpired();
	}

	await createProfileSession(result.claimantId);
	return NextResponse.redirect(new URL("/profiel/bewerken?welcome=1", BASE_URL), 303);
}
