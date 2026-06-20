import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { businesses, claims, profileUsers } from "@/lib/db/schema";
import { peekMagicClaimToken, validateAndUseMagicClaimToken } from "@/lib/magic-claim";
import { createProfileSession, hashPassword } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

function htmlPage(title: string, body: string, status = 200): NextResponse {
	const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Ondernemen in de Kempen</title>
  <style>
    body { margin: 0; padding: 0; background: #FAFAF8; font-family: 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; color: #333; }
    .container { max-width: 520px; margin: 64px auto; padding: 40px; background: #fff; border-radius: 12px; box-shadow: 0 2px 12px rgba(0,0,0,0.08); }
    h1 { font-size: 22px; color: #111; margin: 0 0 16px; }
    p { font-size: 15px; line-height: 1.6; color: #555; margin: 0 0 16px; }
    .btn { display: inline-block; background: #0C7ABF; color: #fff; text-decoration: none; padding: 12px 28px; border-radius: 8px; font-size: 15px; font-weight: 600; margin-top: 8px; border: 0; cursor: pointer; font-family: inherit; }
    .btn:hover { background: #0a6aa3; }
    .btn-secondary { display: inline-block; background: transparent; color: #555; text-decoration: underline; padding: 12px 0; font-size: 14px; margin-top: 4px; margin-left: 16px; border: 0; cursor: pointer; font-family: inherit; }
    .btn-secondary:hover { color: #111; }
    .biz-card { padding: 16px; background: #FDF8F3; border-radius: 8px; margin: 16px 0; border: 1px solid #e8dfd1; }
    .biz-name { font-weight: 600; color: #111; font-size: 16px; }
    .biz-addr { color: #666; font-size: 13px; margin-top: 4px; }
    .icon { font-size: 48px; margin-bottom: 16px; text-align: center; }
    .center { text-align: center; }
    .footer { font-size: 12px; color: #888; margin-top: 24px; text-align: center; }
  </style>
</head>
<body>
  <div class="container">
    ${body}
  </div>
</body>
</html>`;
	return new NextResponse(html, {
		status,
		headers: { "Content-Type": "text/html; charset=utf-8" },
	});
}

function escapeHtml(text: string): string {
	return text
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;");
}

function invalidLinkPage(): NextResponse {
	return htmlPage(
		"Ongeldige link",
		`<div class="icon">⚠️</div>
		 <h1 class="center">Ongeldige of verlopen link</h1>
		 <p class="center">Deze claim-link is ongeldig, verlopen of al gebruikt. Magic-links zijn 7 dagen geldig en kunnen slechts één keer worden gebruikt.</p>
		 <p class="center">Je kunt je profiel alsnog claimen via de reguliere procedure.</p>
		 <p class="center"><a href="${BASE_URL}/profiel-claimen" class="btn">Profiel claimen</a></p>`,
	);
}

// GET — toont een bevestigings-pagina ZONDER de claim te activeren.
// Voorkomt dat email security-scanners de claim onbedoeld voltooien door simpelweg
// de link te openen. De daadwerkelijke claim gebeurt pas bij POST (form-submit).
export async function GET(request: NextRequest): Promise<NextResponse> {
	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`magic-claim-peek:${ip}`, 30, 60_000);
	if (!success) {
		return htmlPage(
			"Te veel verzoeken",
			`<div class="icon">⏳</div>
			 <h1 class="center">Te veel verzoeken</h1>
			 <p class="center">Probeer het over een minuut opnieuw.</p>`,
			429,
		);
	}

	const token = request.nextUrl.searchParams.get("token");
	if (!token) return invalidLinkPage();

	const peeked = peekMagicClaimToken(token);
	if (!peeked) return invalidLinkPage();

	const business = db.select().from(businesses).where(eq(businesses.id, peeked.businessId)).get();
	if (!business || business.status !== "active") {
		return htmlPage(
			"Bedrijf niet gevonden",
			`<div class="icon">🔍</div>
			 <h1 class="center">Bedrijf niet gevonden</h1>
			 <p class="center">Het bedrijf bij deze link bestaat niet meer of is niet actief.</p>
			 <p class="center"><a href="${BASE_URL}/bedrijvengids" class="btn">Naar de bedrijvengids</a></p>`,
		);
	}

	if (business.claimedBy) {
		return htmlPage(
			"Al geclaimd",
			`<div class="icon">✅</div>
			 <h1 class="center">Dit profiel is al geclaimd</h1>
			 <p class="center"><strong>${escapeHtml(business.name)}</strong> is al geclaimd door een gebruiker. Als je denkt dat dit niet klopt, neem dan contact met ons op.</p>
			 <p class="center"><a href="${BASE_URL}/contact" class="btn">Contact opnemen</a></p>`,
		);
	}

	const addr = [business.street, business.city].filter(Boolean).join(", ");
	const safeName = escapeHtml(business.name);
	const safeAddr = escapeHtml(addr);

	return htmlPage(
		"Profiel claimen",
		`<h1>Je profiel claimen</h1>
		 <p>Hieronder zie je het profiel dat aan deze link gekoppeld is. Klik op <strong>"Profiel claimen"</strong> om het beheer over dit profiel te krijgen.</p>
		 <div class="biz-card">
		   <div class="biz-name">${safeName}</div>
		   ${safeAddr ? `<div class="biz-addr">${safeAddr}</div>` : ""}
		 </div>
		 <form method="POST" action="/api/profiel/magic-claim">
		   <input type="hidden" name="token" value="${escapeHtml(token)}">
		   <button type="submit" class="btn">Profiel claimen</button>
		   <a href="${BASE_URL}/contact" class="btn-secondary">Niet mijn profiel</a>
		 </form>
		 <p class="footer">Door op "Profiel claimen" te klikken krijg je toegang om dit bedrijfsprofiel te bewerken. Je kunt je claim later altijd weer intrekken.</p>`,
	);
}

// POST — voert de daadwerkelijke claim uit. Vereist menselijke form-submit (anti-scanner).
export async function POST(request: NextRequest): Promise<NextResponse> {
	if (!isValidOrigin(request)) {
		return htmlPage(
			"Verzoek geweigerd",
			`<div class="icon">⚠️</div>
			 <h1 class="center">Verzoek geweigerd</h1>
			 <p class="center">Dit verzoek lijkt niet uit een browser te komen. Open de claim-link direct in je browser en probeer het opnieuw.</p>`,
			403,
		);
	}

	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`magic-claim-confirm:${ip}`, 10, 60_000);
	if (!success) {
		return htmlPage(
			"Te veel verzoeken",
			`<div class="icon">⏳</div>
			 <h1 class="center">Te veel verzoeken</h1>
			 <p class="center">Probeer het over een minuut opnieuw.</p>`,
			429,
		);
	}

	const formData = await request.formData();
	const token = formData.get("token");
	if (typeof token !== "string" || !token) return invalidLinkPage();

	const result = validateAndUseMagicClaimToken(token);
	if (!result) return invalidLinkPage();

	const { businessId, email } = result;

	const business = db.select().from(businesses).where(eq(businesses.id, businessId)).get();
	if (!business || business.status !== "active") {
		return htmlPage(
			"Bedrijf niet gevonden",
			`<div class="icon">🔍</div>
			 <h1 class="center">Bedrijf niet gevonden</h1>
			 <p class="center">Het bedrijf bij deze link bestaat niet meer of is niet actief.</p>
			 <p class="center"><a href="${BASE_URL}/bedrijvengids" class="btn">Naar de bedrijvengids</a></p>`,
		);
	}

	if (business.claimedBy) {
		return htmlPage(
			"Al geclaimd",
			`<div class="icon">✅</div>
			 <h1 class="center">Dit profiel is al geclaimd</h1>
			 <p class="center"><strong>${escapeHtml(business.name)}</strong> is al geclaimd door een andere gebruiker.</p>
			 <p class="center"><a href="${BASE_URL}/contact" class="btn">Contact opnemen</a></p>`,
		);
	}

	let userId: number;
	const existingUser = db
		.select()
		.from(profileUsers)
		.where(eq(profileUsers.email, email.toLowerCase().trim()))
		.get();
	if (existingUser) {
		userId = existingUser.id;
	} else {
		const randomPassword = randomBytes(24).toString("hex");
		const passwordHash = await hashPassword(randomPassword);
		const name = business.contactPerson || business.name;
		const placeholderPhone = `+00${Date.now()}`;
		const now = new Date();
		const inserted = db
			.insert(profileUsers)
			.values({
				name,
				email: email.toLowerCase().trim(),
				phone: placeholderPhone,
				passwordHash,
				status: "active",
				createdAt: now,
				updatedAt: now,
			})
			.returning({ id: profileUsers.id })
			.get();
		userId = inserted.id;
	}

	const now = new Date();
	db.insert(claims)
		.values({
			entityType: "business",
			entityId: businessId,
			claimantId: userId,
			status: "approved",
			verificationMethod: "admin_manual",
			adminNotes: "Auto-approved via magic claim link (email outreach, confirmed via POST)",
			requestedAt: now,
			verifiedAt: now,
			decidedAt: now,
		})
		.run();

	db.update(businesses)
		.set({ claimedBy: userId, updatedAt: now })
		.where(eq(businesses.id, businessId))
		.run();

	await createProfileSession(userId);

	return NextResponse.redirect(new URL("/profiel/bewerken?welcome=1", BASE_URL), 303);
}
