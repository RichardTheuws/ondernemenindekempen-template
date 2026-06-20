import { validateProfileSession } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { generateLinkToken, getTelegramLink } from "@/lib/telegram-link";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

const BOT_USERNAME = process.env.TELEGRAM_BOT_USERNAME ?? "ondernemenindekempen_bot";

/**
 * POST /api/profiel/telegram/generate-link
 *
 * Genereer een eenmalig link-token voor de huidige user en retourneer de
 * Telegram deep-link URL. Rate-limit: 5/uur per IP (PRD §8.2).
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const rl = rateLimit(`telegram_link:${ip}`, 5, 60 * 60 * 1000);
	if (!rl.success) {
		return NextResponse.json(
			{ error: "Te veel verzoeken. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	if (getTelegramLink(user.id)) {
		return NextResponse.json(
			{ error: "Je account is al gekoppeld aan Telegram. Ontkoppel eerst." },
			{ status: 409 },
		);
	}

	const token = generateLinkToken(user.id);
	const startUrl = `https://t.me/${BOT_USERNAME}?start=link_${token}`;

	return NextResponse.json({ url: startUrl, token });
}
