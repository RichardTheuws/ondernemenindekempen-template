import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { sendNewMessageEmail } from "@/lib/email/transactional";
import { notifyUserOfNewMessage } from "@/lib/notifications";
import { isValidOrigin } from "@/lib/security";
import { NextResponse } from "next/server";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * POST /api/admin/berichten/conversations/[id]/messages
 * Admin sends a reply in an existing conversation.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const admin = await validateSession();
	if (!admin) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const { id } = await params;
	const conversationId = Number(id);
	if (Number.isNaN(conversationId)) {
		return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
	}

	// Get conversation
	const conversation = sqlite
		.prepare("SELECT id, subject, participant_one, participant_two FROM conversations WHERE id = ?")
		.get(conversationId) as
		| {
				id: number;
				subject: string;
				participant_one: number;
				participant_two: number;
		  }
		| undefined;

	if (!conversation) {
		return NextResponse.json({ error: "Gesprek niet gevonden" }, { status: 404 });
	}

	let body: { body: string };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldig verzoek" }, { status: 400 });
	}

	const messageBody = body.body;
	if (!messageBody || typeof messageBody !== "string") {
		return NextResponse.json({ error: "Bericht is verplicht" }, { status: 400 });
	}
	if (messageBody.length > 5000) {
		return NextResponse.json({ error: "Bericht mag maximaal 5000 tekens zijn" }, { status: 400 });
	}

	const now = Math.floor(Date.now() / 1000);

	// Insert message from admin (senderId = 0)
	const msgResult = sqlite
		.prepare(
			"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, 0, ?, ?)",
		)
		.run(conversationId, messageBody.trim(), now);
	const messageId = Number(msgResult.lastInsertRowid);

	// Update conversation lastMessageAt
	sqlite
		.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?")
		.run(now, conversationId);

	// Mark admin's messages as read (admin just wrote them)
	// Also mark any unread messages from user as read (admin is viewing)
	sqlite
		.prepare(
			"UPDATE conversation_messages SET read_at = ? WHERE conversation_id = ? AND sender_id != 0 AND read_at IS NULL",
		)
		.run(now, conversationId);

	// Determine the other participant (the user)
	const userId =
		conversation.participant_one !== 0
			? conversation.participant_one
			: conversation.participant_two;

	// Notify the user (email + Telegram indien gekoppeld)
	if (userId !== 0) {
		const recipient = sqlite
			.prepare("SELECT email, name FROM profile_users WHERE id = ?")
			.get(userId) as { email: string | null; name: string } | undefined;
		if (recipient?.email) {
			const convUrl = `${BASE_URL}/profiel/berichten/${conversationId}`;
			sendNewMessageEmail(
				recipient.email,
				"Richard - OidK",
				conversation.subject,
				messageBody.trim().slice(0, 200),
				convUrl,
			).catch(() => {});
		}
		notifyUserOfNewMessage({
			recipientUserId: userId,
			senderName: "Richard - OidK",
			subject: conversation.subject,
			bodyPreview: messageBody.trim().slice(0, 200),
			conversationId,
		}).catch(() => {});
	}

	return NextResponse.json(
		{
			message: {
				id: messageId,
				senderId: 0,
				senderName: "Richard - OidK",
				body: messageBody.trim(),
				readAt: null,
				createdAt: now,
				isOwn: true,
			},
		},
		{ status: 201 },
	);
}
