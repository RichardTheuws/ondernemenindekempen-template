import { validateProfileSession } from "@/lib/profile-auth";
import { isValidOrigin } from "@/lib/security";
import { unlinkTelegram } from "@/lib/telegram-link";
import { NextResponse } from "next/server";

/**
 * DELETE /api/profiel/telegram/unlink
 *
 * Verwijder de Telegram-koppeling voor de huidige user.
 */
export async function DELETE(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const removed = unlinkTelegram(user.id);
	return NextResponse.json({ success: true, hadLink: removed });
}
