import { sqlite } from "@/lib/db";
import { sendNewMessageEmail } from "@/lib/email/transactional";
import { shouldSendEmailToUser } from "@/lib/notification-debounce";
import { escapeHtml, notifyUserOfNewMessage, sendTelegram } from "@/lib/notifications";
import { validateProfileSession } from "@/lib/profile-auth";
import { rateLimit } from "@/lib/rate-limit";
import { isValidOrigin } from "@/lib/security";
import { headers } from "next/headers";
import { NextResponse } from "next/server";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

/**
 * POST /api/berichten/conversations/[id]/messages
 * Send a message in an existing conversation.
 */
export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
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

	// Rate limit: 30 messages per hour
	const headersList = await headers();
	const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
	const rl = rateLimit(`msg_send:${ip}`, 30, 60 * 60 * 1000);
	if (!rl.success) {
		return NextResponse.json(
			{ error: "Te veel berichten. Probeer het later opnieuw." },
			{ status: 429 },
		);
	}

	const { id } = await params;
	const conversationId = Number(id);
	if (Number.isNaN(conversationId)) {
		return NextResponse.json({ error: "Ongeldig gesprek-ID" }, { status: 400 });
	}

	// Get conversation and verify user is a participant
	const conversation = sqlite
		.prepare(
			"SELECT id, subject, participant_one, participant_two, is_admin_thread FROM conversations WHERE id = ?",
		)
		.get(conversationId) as
		| {
				id: number;
				subject: string;
				participant_one: number;
				participant_two: number;
				is_admin_thread: number;
		  }
		| undefined;

	if (!conversation) {
		return NextResponse.json({ error: "Gesprek niet gevonden" }, { status: 404 });
	}

	if (conversation.participant_one !== user.id && conversation.participant_two !== user.id) {
		return NextResponse.json({ error: "Geen toegang tot dit gesprek" }, { status: 403 });
	}

	// Bepaal de andere deelnemer (0 = admin-thread).
	const otherId =
		conversation.participant_one === user.id
			? conversation.participant_two
			: conversation.participant_one;

	// Voor user-to-user: haal ontvanger op en weiger reply als profiel niet meer
	// actief is (PRD §3.1.6). Hergebruikt hieronder voor email-notificatie.
	let recipient: { email: string | null; name: string; status: string } | undefined;
	if (otherId !== 0) {
		recipient = sqlite
			.prepare("SELECT email, name, status FROM profile_users WHERE id = ?")
			.get(otherId) as { email: string | null; name: string; status: string } | undefined;
		if (!recipient || recipient.status !== "active") {
			return NextResponse.json({ error: "Ontvanger is niet meer actief" }, { status: 400 });
		}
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

	// Insert message
	const msgResult = sqlite
		.prepare(
			"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)",
		)
		.run(conversationId, user.id, messageBody.trim(), now);
	const messageId = Number(msgResult.lastInsertRowid);

	// Update conversation lastMessageAt
	sqlite
		.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?")
		.run(now, conversationId);

	// Send notifications:
	// - Admin thread (otherId === 0): altijd Telegram naar admin, geen debounce
	//   (admin mag geen berichten missen bij rapid-fire replies).
	// - User-to-user: email naar ontvanger, gedebounced per conversation.
	if (otherId === 0) {
		sendTelegram(
			[
				"<b>Nieuw bericht</b> in bestaand gesprek",
				"",
				`<b>Van:</b> ${escapeHtml(user.name)}`,
				`<b>Onderwerp:</b> ${escapeHtml(conversation.subject)}`,
				`<b>Bericht:</b> ${escapeHtml(messageBody.trim().slice(0, 300))}`,
			].join("\n"),
			{
				inline_keyboard: [
					[{ text: "Beantwoorden", callback_data: `msg_reply:${conversationId}` }],
					[{ text: "Bekijk in admin", url: `${BASE_URL}/admin/berichten` }],
				],
			},
		).catch(() => {});
	} else {
		// User-to-user reply: email (gedebounced) + Telegram (altijd als gekoppeld).
		if (recipient?.email && shouldSendEmailToUser(conversationId)) {
			const convUrl = `${BASE_URL}/profiel/berichten/${conversationId}`;
			sendNewMessageEmail(
				recipient.email,
				user.name,
				conversation.subject,
				messageBody.trim().slice(0, 200),
				convUrl,
			).catch(() => {});
		}
		notifyUserOfNewMessage({
			recipientUserId: otherId,
			senderName: user.name,
			subject: conversation.subject,
			bodyPreview: messageBody.trim().slice(0, 200),
			conversationId,
		}).catch(() => {});
	}

	return NextResponse.json(
		{
			message: {
				id: messageId,
				senderId: user.id,
				senderName: user.name,
				body: messageBody.trim(),
				readAt: null,
				createdAt: now,
				isOwn: true,
			},
		},
		{ status: 201 },
	);
}
