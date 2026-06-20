import { db } from "@/lib/db";
import { subscribers } from "@/lib/db/schema";
import { isValidOrigin } from "@/lib/security";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 403 });
	}

	try {
		const body = await request.json();
		const token = body.token?.trim();

		if (!token) {
			return NextResponse.json({ error: "Token is verplicht" }, { status: 400 });
		}

		const subscriber = db.select().from(subscribers).where(eq(subscribers.token, token)).get();

		if (!subscriber) {
			return NextResponse.json({ error: "Ongeldige afmeldlink" }, { status: 404 });
		}

		if (subscriber.status === "unsubscribed") {
			return NextResponse.json({ success: true, message: "Al afgemeld" });
		}

		db.update(subscribers)
			.set({
				status: "unsubscribed",
				unsubscribedAt: new Date(),
			})
			.where(eq(subscribers.id, subscriber.id))
			.run();

		return NextResponse.json({ success: true });
	} catch (error) {
		console.error("Nieuwsbrief afmelden error:", error);
		return NextResponse.json({ error: "Er ging iets mis bij het afmelden" }, { status: 500 });
	}
}
