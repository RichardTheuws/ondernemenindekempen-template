import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

/**
 * GET /api/berichten/unread-count
 * Return total unread message count for the current user.
 */
export async function GET() {
	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	// Rate limit: 120 per hour
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const rl = rateLimit(`unread_count:${ip}`, 120, 60 * 60 * 1000);
	if (!rl.success) {
		return NextResponse.json({ error: "Te veel verzoeken" }, { status: 429 });
	}

	const result = sqlite
		.prepare(
			`SELECT COUNT(*) as count
			FROM conversation_messages cm
			JOIN conversations c ON c.id = cm.conversation_id
			WHERE (c.participant_one = ? OR c.participant_two = ?)
			AND cm.sender_id != ?
			AND cm.read_at IS NULL`,
		)
		.get(user.id, user.id, user.id) as { count: number };

	return NextResponse.json({ unreadCount: result.count });
}
