import { db } from "@/lib/db";
import { associations, businesses, claims, gemeenten } from "@/lib/db/schema";
import { verifyObjectionToken } from "@/lib/email/transactional";
import { getEntityName } from "@/lib/entity-utils";
import { sendTelegram } from "@/lib/notifications";
import { rateLimit } from "@/lib/rate-limit";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
	const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const { success } = rateLimit(`bezwaar:${ip}`, 5, 60_000); // 5 per minute
	if (!success) {
		return htmlResponse("Te veel verzoeken", "Probeer het over een minuut opnieuw.", 429);
	}

	const { searchParams } = new URL(request.url);
	const token = searchParams.get("token");

	if (!token) {
		return htmlResponse("Ongeldige link", "Er ontbreekt een verificatietoken.", 400);
	}

	const claimId = verifyObjectionToken(token);
	if (claimId === null) {
		return htmlResponse(
			"Link verlopen of ongeldig",
			"Deze bezwaarlink is verlopen of ongeldig. Neem contact op via onze website als je bezwaar wilt maken.",
			400,
		);
	}

	// Look up the claim
	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim) {
		return htmlResponse("Claim niet gevonden", "Deze claim bestaat niet meer.", 404);
	}

	if (claim.clientObjection === 1) {
		return htmlResponse(
			"Bezwaar al geregistreerd",
			"Je bezwaar is eerder al geregistreerd. Het beheer is ingetrokken.",
			200,
		);
	}

	if (claim.status === "revoked") {
		return htmlResponse(
			"Claim al ingetrokken",
			"Het beheer van je profiel is al ingetrokken.",
			200,
		);
	}

	const entityName = getEntityName(claim.entityType, claim.entityId);

	// Set objection flag and revoke claim
	db.update(claims)
		.set({
			clientObjection: 1,
			status: "revoked",
			decidedAt: new Date(),
		})
		.where(eq(claims.id, claimId))
		.run();

	// Clear claimedBy on the entity
	if (claim.entityType === "business") {
		db.update(businesses)
			.set({ claimedBy: null, updatedAt: new Date() })
			.where(eq(businesses.id, claim.entityId))
			.run();
	} else if (claim.entityType === "association") {
		db.update(associations)
			.set({ claimedBy: null, updatedAt: new Date() })
			.where(eq(associations.id, claim.entityId))
			.run();
	} else if (claim.entityType === "gemeente") {
		db.update(gemeenten)
			.set({ claimedBy: null, updatedAt: new Date() })
			.where(eq(gemeenten.id, claim.entityId))
			.run();
	}

	// Send Telegram notification to admin
	await sendTelegram(
		[
			"<b>Bezwaar ontvangen</b>",
			"",
			`<b>Entiteit:</b> ${entityName}`,
			`<b>E-mail:</b> ${claim.clientEmail ?? "onbekend"}`,
			"",
			"Het beheer is automatisch ingetrokken.",
		].join("\n"),
	);

	return htmlResponse(
		"Je bezwaar is geregistreerd",
		`Het beheer van het profiel van <strong>${entityName}</strong> is ingetrokken. De beheerder heeft geen toegang meer tot je profiel.`,
		200,
	);
}

function htmlResponse(title: string, message: string, status: number): NextResponse {
	const html = `<!DOCTYPE html>
<html lang="nl">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${title} — Ondernemen in de Kempen</title>
  <style>
    body { margin: 0; padding: 32px 16px; background: #F9FAFB; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; color: #111827; }
    .card { max-width: 480px; margin: 40px auto; background: #fff; border-radius: 8px; border: 1px solid #E5E7EB; padding: 32px; }
    h1 { font-size: 20px; margin: 0 0 12px; }
    p { color: #4B5563; line-height: 1.6; }
    a { color: #111827; }
  </style>
</head>
<body>
  <div class="card">
    <h1>${title}</h1>
    <p>${message}</p>
    <p style="margin-top: 24px;"><a href="https://www.ondernemenindekempen.nl">Terug naar Ondernemen in de Kempen</a></p>
  </div>
</body>
</html>`;

	return new NextResponse(html, {
		status,
		headers: { "Content-Type": "text/html; charset=utf-8" },
	});
}
