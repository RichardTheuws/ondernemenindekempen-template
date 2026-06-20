import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import { sendNewMessageEmail } from "@/lib/email/transactional";
import { notifyUserOfNewMessage } from "@/lib/notifications";
import { isValidOrigin } from "@/lib/security";
import { NextResponse } from "next/server";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * GET /api/admin/berichten/conversations
 * List ALL conversations for admin overview.
 */
export async function GET() {
	const admin = await validateSession();
	if (!admin) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const conversations = sqlite
		.prepare(
			`SELECT
				c.id,
				c.subject,
				c.participant_one,
				c.participant_two,
				c.is_admin_thread,
				c.last_message_at,
				c.status,
				c.created_at,
				(SELECT body FROM conversation_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_message,
				(SELECT sender_id FROM conversation_messages WHERE conversation_id = c.id ORDER BY created_at DESC LIMIT 1) as last_sender_id,
				(SELECT COUNT(*) FROM conversation_messages WHERE conversation_id = c.id AND sender_id != 0 AND read_at IS NULL) as unread_count
			FROM conversations c
			ORDER BY c.last_message_at DESC`,
		)
		.all() as Array<{
		id: number;
		subject: string;
		participant_one: number;
		participant_two: number;
		is_admin_thread: number;
		last_message_at: number;
		status: string;
		created_at: number;
		last_message: string | null;
		last_sender_id: number | null;
		unread_count: number;
	}>;

	// Collect all participant IDs for name resolution
	const userIds = new Set<number>();
	for (const c of conversations) {
		if (c.participant_one !== 0) userIds.add(c.participant_one);
		if (c.participant_two !== 0) userIds.add(c.participant_two);
	}

	const nameMap = new Map<number, string>();
	nameMap.set(0, "Richard - OidK");
	if (userIds.size > 0) {
		const placeholders = Array.from(userIds)
			.map(() => "?")
			.join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...userIds) as Array<{ id: number; name: string }>;
		for (const row of rows) {
			nameMap.set(row.id, row.name);
		}
	}

	const result = conversations.map((c) => ({
		id: c.id,
		subject: c.subject,
		participantOneName: nameMap.get(c.participant_one) ?? "Onbekend",
		participantTwoName: nameMap.get(c.participant_two) ?? "Onbekend",
		participantOneId: c.participant_one,
		participantTwoId: c.participant_two,
		isAdminThread: c.is_admin_thread === 1,
		lastMessageAt: c.last_message_at,
		lastMessage: c.last_message ? c.last_message.slice(0, 100) : null,
		lastSenderId: c.last_sender_id,
		unreadCount: c.unread_count,
		status: c.status,
		createdAt: c.created_at,
	}));

	return NextResponse.json({ conversations: result });
}

/**
 * POST /api/admin/berichten/conversations
 * Admin starts a new conversation with a user.
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const admin = await validateSession();
	if (!admin) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	let body: { userId: number; subject: string; body: string };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldig verzoek" }, { status: 400 });
	}

	const { userId, subject, body: messageBody } = body;

	if (!userId || !subject || !messageBody) {
		return NextResponse.json({ error: "Verplichte velden ontbreken" }, { status: 400 });
	}
	if (typeof subject !== "string" || subject.length > 200) {
		return NextResponse.json({ error: "Onderwerp mag maximaal 200 tekens zijn" }, { status: 400 });
	}
	if (typeof messageBody !== "string" || messageBody.length > 5000) {
		return NextResponse.json({ error: "Bericht mag maximaal 5000 tekens zijn" }, { status: 400 });
	}

	// Verify user exists
	const recipient = sqlite
		.prepare("SELECT id, email, name FROM profile_users WHERE id = ?")
		.get(userId) as { id: number; email: string | null; name: string } | undefined;
	if (!recipient) {
		return NextResponse.json({ error: "Gebruiker niet gevonden" }, { status: 404 });
	}

	const now = Math.floor(Date.now() / 1000);

	// Create conversation (admin = participantTwo = 0, isAdminThread = 1)
	const convResult = sqlite
		.prepare(
			"INSERT INTO conversations (subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at) VALUES (?, ?, 0, 1, ?, 'active', ?)",
		)
		.run(subject.trim(), userId, now, now);
	const conversationId = Number(convResult.lastInsertRowid);

	// Create first message from admin (senderId = 0)
	sqlite
		.prepare(
			"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, 0, ?, ?)",
		)
		.run(conversationId, messageBody.trim(), now);

	// Notify user (email + Telegram indien gekoppeld)
	if (recipient.email) {
		const convUrl = `${BASE_URL}/profiel/berichten/${conversationId}`;
		sendNewMessageEmail(
			recipient.email,
			"Richard - OidK",
			subject.trim(),
			messageBody.trim().slice(0, 200),
			convUrl,
		).catch(() => {});
	}
	notifyUserOfNewMessage({
		recipientUserId: userId,
		senderName: "Richard - OidK",
		subject: subject.trim(),
		bodyPreview: messageBody.trim().slice(0, 200),
		conversationId,
	}).catch(() => {});

	return NextResponse.json({ conversationId }, { status: 201 });
}
