import { db, sqlite } from "@/lib/db";
import { claims } from "@/lib/db/schema";
import { isValidOrigin } from "@/lib/security";
import { eq } from "drizzle-orm";
import { type NextRequest, NextResponse } from "next/server";

export async function POST(request: NextRequest) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	try {
		const { claimId } = await request.json();
		if (!claimId) {
			return NextResponse.json({ error: "claimId is verplicht" }, { status: 400 });
		}

		const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
		if (!claim || !claim.verificationToken) {
			return NextResponse.json({ error: "Claim niet gevonden" }, { status: 404 });
		}

		// Get entity website
		let website: string | null = null;
		if (claim.entityType === "business") {
			const row = sqlite
				.prepare("SELECT website FROM businesses WHERE id = ?")
				.get(claim.entityId) as { website: string | null } | undefined;
			website = row?.website ?? null;
		}

		if (!website) {
			return NextResponse.json(
				{ error: "Geen website gevonden voor dit profiel" },
				{ status: 400 },
			);
		}

		// Fetch website and check for meta tag
		const url = website.startsWith("http") ? website : `https://${website}`;
		const response = await fetch(url, {
			signal: AbortSignal.timeout(10000),
			headers: { "User-Agent": "OIDKVerifier/1.0" },
		});
		const html = await response.text();

		const metaPattern = new RegExp(
			`<meta\\s+name=["']oidk-verify["']\\s+content=["']${claim.verificationToken}["']`,
			"i",
		);

		if (metaPattern.test(html)) {
			db.update(claims)
				.set({ status: "verified", verifiedAt: new Date(), verificationMethod: "domain_meta" })
				.where(eq(claims.id, claimId))
				.run();

			return NextResponse.json({ verified: true });
		}

		return NextResponse.json({ verified: false, message: "Meta tag niet gevonden op de website" });
	} catch {
		return NextResponse.json({ error: "Verificatie mislukt" }, { status: 500 });
	}
}
