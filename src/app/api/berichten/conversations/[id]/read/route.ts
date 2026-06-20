import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { isValidOrigin } from "@/lib/security";
import { NextResponse } from "next/server";

/**
 * POST /api/berichten/conversations/[id]/read
 * Mark all messages in conversation as read for the current user.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const { id } = await params;
	const conversationId = Number(id);
	if (Number.isNaN(conversationId)) {
		return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
	}

	// Verify user is a participant
	const conversation = sqlite
		.prepare("SELECT participant_one, participant_two FROM conversations WHERE id = ?")
		.get(conversationId) as
		| {
				participant_one: number;
				participant_two: number;
		  }
		| undefined;

	if (!conversation) {
		return NextResponse.json({ error: "Gesprek niet gevonden" }, { status: 404 });
	}

	if (conversation.participant_one !== user.id && conversation.participant_two !== user.id) {
		return NextResponse.json({ error: "Geen toegang tot dit gesprek" }, { status: 403 });
	}

	// Mark messages from other party as read
	const now = Math.floor(Date.now() / 1000);
	const result = sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
		)
		.run(now, conversationId, user.id);

	return NextResponse.json({ marked: result.changes });
}
