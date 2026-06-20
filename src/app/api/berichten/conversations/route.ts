import { sqlite } from "@/lib/db";
import { sendNewMessageEmail } from "@/lib/email/transactional";
import { escapeHtml, notifyUserOfNewMessage, sendTelegram } from "@/lib/notifications";
import { validateProfileSession } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * GET /api/berichten/conversations
 * List current user's conversations with last message preview + unread count.
 */
export async function GET() {
	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	// Verify user has an approved claim
	const hasClaim = sqlite
		.prepare("SELECT 1 FROM claims WHERE claimant_id = ? AND status = 'approved' LIMIT 1")
		.get(user.id) as { 1: number } | undefined;
	if (!hasClaim) {
		return NextResponse.json({ error: "Geen geverifieerd profiel" }, { status: 403 });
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
				(SELECT COUNT(*) FROM conversation_messages WHERE conversation_id = c.id AND sender_id != ? AND read_at IS NULL) as unread_count
			FROM conversations c
			WHERE c.participant_one = ? OR c.participant_two = ?
			ORDER BY c.last_message_at DESC`,
		)
		.all(user.id, user.id, user.id) as Array<{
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

	// Collect other participant IDs to resolve names
	const otherIds = new Set<number>();
	for (const c of conversations) {
		const otherId = c.participant_one === user.id ? c.participant_two : c.participant_one;
		if (otherId !== 0) otherIds.add(otherId);
	}

	// Batch lookup names
	const nameMap = new Map<number, string>();
	nameMap.set(0, "Richard - OidK");
	if (otherIds.size > 0) {
		const placeholders = Array.from(otherIds)
			.map(() => "?")
			.join(",");
		const rows = sqlite
			.prepare(`SELECT id, name FROM profile_users WHERE id IN (${placeholders})`)
			.all(...otherIds) as Array<{ id: number; name: string }>;
		for (const row of rows) {
			nameMap.set(row.id, row.name);
		}
	}

	const result = conversations.map((c) => {
		const otherId = c.participant_one === user.id ? c.participant_two : c.participant_one;
		return {
			id: c.id,
			subject: c.subject,
			otherParticipantId: otherId,
			otherParticipantName: nameMap.get(otherId) ?? "Onbekend",
			isAdminThread: c.is_admin_thread === 1,
			lastMessageAt: c.last_message_at,
			lastMessage: c.last_message ? c.last_message.slice(0, 100) : null,
			lastSenderId: c.last_sender_id,
			unreadCount: c.unread_count,
			status: c.status,
			createdAt: c.created_at,
		};
	});

	return NextResponse.json({ conversations: result });
}

/**
 * POST /api/berichten/conversations
 * Create a new conversation. Auth: profile session + verified.
 */
export async function POST(request: Request) {
	if (!isValidOrigin(request)) {
		return NextResponse.json({ error: "Ongeldige oorsprong" }, { status: 403 });
	}

	const user = await validateProfileSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	// Verify user has an approved claim
	const hasClaim = sqlite
		.prepare("SELECT 1 FROM claims WHERE claimant_id = ? AND status = 'approved' LIMIT 1")
		.get(user.id) as { 1: number } | undefined;
	if (!hasClaim) {
		return NextResponse.json({ error: "Geen geverifieerd profiel" }, { status: 403 });
	}

	// Rate limit: 10 conversations per hour
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const rl = rateLimit(`conv_create:${ip}`, 10, 60 * 60 * 1000);
	if (!rl.success) {
		return NextResponse.json(
			{ error: "Te veel verzoeken. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	let body: { recipientId: number; subject: string; body: string };
	try {
		body = await request.json();
	} catch {
		return NextResponse.json({ error: "Ongeldig verzoek" }, { status: 400 });
	}

	const { recipientId, subject, body: messageBody } = body;

	// Validate input (recipientId 0 = admin, so check for undefined/null explicitly)
	if (recipientId === undefined || recipientId === null || !subject || !messageBody) {
		return NextResponse.json({ error: "Verplichte velden ontbreken" }, { status: 400 });
	}
	if (typeof subject !== "string" || subject.length > 200) {
		return NextResponse.json({ error: "Onderwerp mag maximaal 200 tekens zijn" }, { status: 400 });
	}
	if (typeof messageBody !== "string" || messageBody.length > 5000) {
		return NextResponse.json({ error: "Bericht mag maximaal 5000 tekens zijn" }, { status: 400 });
	}

	// Cannot message yourself
	if (recipientId === user.id) {
		return NextResponse.json({ error: "Je kunt geen bericht naar jezelf sturen" }, { status: 400 });
	}

	// Check if recipient exists and is active (unless admin = 0)
	const isAdminThread = recipientId === 0;
	if (!isAdminThread) {
		const recipient = sqlite
			.prepare("SELECT id, status FROM profile_users WHERE id = ?")
			.get(recipientId) as { id: number; status: string } | undefined;
		if (!recipient || recipient.status !== "active") {
			return NextResponse.json(
				{ error: "Ontvanger niet gevonden of niet actief" },
				{ status: 400 },
			);
		}
	}

	const now = Math.floor(Date.now() / 1000);

	// Create conversation
	const convResult = sqlite
		.prepare(
			"INSERT INTO conversations (subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at) VALUES (?, ?, ?, ?, ?, 'active', ?)",
		)
		.run(subject.trim(), user.id, recipientId, isAdminThread ? 1 : 0, now, now);
	const conversationId = Number(convResult.lastInsertRowid);

	// Create first message
	sqlite
		.prepare(
			"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)",
		)
		.run(conversationId, user.id, messageBody.trim(), now);

	// Send email notification to recipient
	if (isAdminThread) {
		// Admin thread: notify admin via Telegram
		sendTelegram(
			[
				"<b>Nieuw bericht</b> van profiel-gebruiker",
				"",
				`<b>Van:</b> ${escapeHtml(user.name)}`,
				`<b>Onderwerp:</b> ${escapeHtml(subject.trim())}`,
				`<b>Bericht:</b> ${escapeHtml(messageBody.trim().slice(0, 300))}`,
			].join("\n"),
			{
				inline_keyboard: [
					[
						{
							text: "Beantwoorden",
							callback_data: `msg_reply:${conversationId}`,
						},
					],
					[
						{
							text: "Bekijk in admin",
							url: `${BASE_URL}/admin/berichten`,
						},
					],
				],
			},
		).catch(() => {});
	} else {
		// User-to-user: email naar ontvanger (als email bekend) + Telegram
		// (alleen als de ontvanger een Telegram-koppeling heeft; notifyUserOfNewMessage
		// doet de no-op check zelf).
		const recipient = sqlite
			.prepare("SELECT email, name FROM profile_users WHERE id = ?")
			.get(recipientId) as { email: string | null; name: string } | undefined;
		if (recipient?.email) {
			const convUrl = `${BASE_URL}/profiel/berichten/${conversationId}`;
			sendNewMessageEmail(
				recipient.email,
				user.name,
				subject.trim(),
				messageBody.trim().slice(0, 200),
				convUrl,
			).catch(() => {});
		}
		notifyUserOfNewMessage({
			recipientUserId: recipientId,
			senderName: user.name,
			subject: subject.trim(),
			bodyPreview: messageBody.trim().slice(0, 200),
			conversationId,
		}).catch(() => {});
	}

	return NextResponse.json({ conversationId }, { status: 201 });
}
