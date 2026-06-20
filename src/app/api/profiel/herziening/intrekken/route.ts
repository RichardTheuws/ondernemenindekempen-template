import { peekReconfirmationDraft, withdrawClaim } from "@/lib/claim-reconfirmation";
import { BASE_URL, escapeHtml, htmlPage, invalidOrExpired } from "@/lib/herziening-pages";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import type { NextRequest, NextResponse } from "next/server";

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
		"Claim intrekken",
		`<h1>Claim intrekken</h1>
		 <p>Je staat op het punt om de claim op dit profiel in te trekken:</p>
		 <div class="biz-card">
		   <div class="biz-name">${safeName}</div>
		 </div>
		 <p>Na intrekking staat het profiel weer als "niet-geclaimd" in de gids. Het bedrijfsprofiel blijft gewoon zichtbaar (we tonen openbare KvK-gegevens), maar er is geen beheerder aan gekoppeld.</p>
		 <form method="POST" action="/api/profiel/herziening/intrekken">
		   <input type="hidden" name="token" value="${safeToken}">
		   <button type="submit" class="btn btn-danger">Ja, claim intrekken</button>
		   <a href="${BASE_URL}/api/profiel/herziening/bevestigen?token=${safeToken}" class="btn-secondary">Toch bevestigen</a>
		 </form>
		 <p class="footer">Vragen? Mail naar <a href="mailto:privacy@ondernemenindekempen.nl">privacy@ondernemenindekempen.nl</a></p>`,
	);
}

// POST — voert de intrekking uit.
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

	const result = withdrawClaim(token);
	if (!result.success) return invalidOrExpired();

	return htmlPage(
		"Claim ingetrokken",
		`<div class="icon">✅</div>
		 <h1 class="center">Claim ingetrokken</h1>
		 <p class="center">De claim is succesvol ingetrokken. Bedankt voor het terugkoppelen — dit helpt ons om de gids zuiver te houden.</p>
		 <p class="center">Mocht je het profiel later alsnog willen beheren, dan kun je dat altijd opnieuw aanvragen via:</p>
		 <p class="center"><a href="${BASE_URL}/profiel-claimen" class="btn">Naar profiel-claimen</a></p>`,
	);
}
