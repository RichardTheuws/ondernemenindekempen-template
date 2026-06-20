import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import { NextResponse } from "next/server";

/**
 * GET /api/berichten/conversations/[id]
 * Get conversation with all messages. Marks unread messages as read.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const { id } = await params;
	const conversationId = Number(id);
	if (Number.isNaN(conversationId)) {
		return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
	}

	// Get conversation and verify user is a participant
	const conversation = sqlite
		.prepare(
			"SELECT id, subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at FROM conversations WHERE id = ?",
		)
		.get(conversationId) as
		| {
				id: number;
				subject: string;
				participant_one: number;
				participant_two: number;
				is_admin_thread: number;
				last_message_at: number;
				status: string;
				created_at: number;
		  }
		| undefined;

	if (!conversation) {
		return NextResponse.json({ error: "Gesprek niet gevonden" }, { status: 404 });
	}

	// Check user is a participant
	if (conversation.participant_one !== user.id && conversation.participant_two !== user.id) {
		return NextResponse.json({ error: "Geen toegang tot dit gesprek" }, { status: 403 });
	}

	// Get all messages
	const messages = sqlite
		.prepare(
			"SELECT id, conversation_id, sender_id, body, read_at, created_at FROM conversation_messages WHERE conversation_id = ? ORDER BY created_at ASC",
		)
		.all(conversationId) as Array<{
		id: number;
		conversation_id: number;
		sender_id: number;
		body: string;
		read_at: number | null;
		created_at: number;
	}>;

	// Mark messages from other party as read
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != ? AND read_at IS NULL",
		)
		.run(now, conversationId, user.id);

	// Resolve participant names
	const nameMap = new Map<number, string>();
	nameMap.set(0, "Richard - OidK");
	const participantIds = new Set<number>();
	if (conversation.participant_one !== 0) participantIds.add(conversation.participant_one);
	if (conversation.participant_two !== 0) participantIds.add(conversation.participant_two);

	if (participantIds.size > 0) {
		const placeholders = Array.from(participantIds)
			.map(() => "?")
			.join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...participantIds) as Array<{ id: number; name: string }>;
		for (const row of rows) {
			nameMap.set(row.id, row.name);
		}
	}

	const otherId =
		conversation.participant_one === user.id
			? conversation.participant_two
			: conversation.participant_one;

	return NextResponse.json({
		conversation: {
			id: conversation.id,
			subject: conversation.subject,
			otherParticipantId: otherId,
			otherParticipantName: nameMap.get(otherId) ?? "Onbekend",
			isAdminThread: conversation.is_admin_thread === 1,
			lastMessageAt: conversation.last_message_at,
			status: conversation.status,
			createdAt: conversation.created_at,
		},
		messages: messages.map((m) => ({
			id: m.id,
			senderId: m.sender_id,
			senderName: nameMap.get(m.sender_id) ?? "Onbekend",
			body: m.body,
			readAt: m.read_at,
			createdAt: m.created_at,
			isOwn: m.sender_id === user.id,
		})),
	});
}
