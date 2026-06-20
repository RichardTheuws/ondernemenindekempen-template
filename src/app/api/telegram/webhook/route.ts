import { db, sqlite } from "@/lib/db";
import {
	events,
	associations,
	businesses,
	claims,
	entityNews,
	feedItems,
	feedSources,
	gemeenten,
	profileUsers,
} from "@/lib/db/schema";
import { rebuildFts } from "@/lib/db/search";
import {
	sendAgencyNotificationEmail,
	sendClaimApprovedEmail,
	sendClaimRejectedEmail,
	sendEmail,
} from "@/lib/email";
import { wrapTemplate } from "@/lib/email/templates";
import { getEntityName } from "@/lib/entity-utils";
import { detectGemeente } from "@/lib/feeds/gemeente-detector";
import {
	answerCallbackQuery,
	buildPendingMessage,
	buildStatsMessage,
	editMessageText,
	escapeHtml,
	notifyUserOfNewMessage,
	sendTelegram,
	sendTelegramToChat,
} from "@/lib/notifications";
import { notifyPublished } from "@/lib/publish";
import {
	getProfileUserByChatId,
	linkTelegramToUser,
	unlinkTelegram,
	validateAndUseLinkToken,
} from "@/lib/telegram-link";
import { generateSlug } from "@/lib/text-utils";
import { and, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";

export async function POST(request: Request) {
	const secret = request.headers.get("x-telegram-bot-api-secret-token");
	if (!secret || secret !== process.env.TELEGRAM_WEBHOOK_SECRET) {
		return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
	}

	const body = await request.json();

	// Handle bot commands (/start, /help, /stats, /pending)
	const message = body.message;
	if (message?.text?.startsWith("/")) {
		await handleBotCommand(message);
		return NextResponse.json({ ok: true });
	}

	// Handle text messages that may consume a stored reply-context.
	// reply_to_message wordt door Telegram-clients NIET automatisch gezet
	// wanneer een gebruiker typt na op een inline-knop te hebben geklikt —
	// dus we kunnen er niet op vertrouwen. handleReplyMessage is een no-op
	// als er geen actieve reply-context is.
	if (message?.text) {
		await handleReplyMessage(message);
		return NextResponse.json({ ok: true });
	}

	const callback = body.callback_query;
	if (!callback) return NextResponse.json({ ok: true });

	const chatId = callback.message?.chat?.id;
	const messageId = callback.message?.message_id;
	const data = callback.data as string;

	try {
		if (data.startsWith("reg_approve:")) {
			const id = Number(data.split(":")[1]);
			await handleRegApprove(id);
			await answerCallbackQuery(callback.id, "Goedgekeurd en actief");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Registratie goedgekeurd");
		} else if (data.startsWith("reg_reject:")) {
			const id = Number(data.split(":")[1]);
			db.update(businesses)
				.set({ status: "archived", updatedAt: new Date() })
				.where(eq(businesses.id, id))
				.run();
			await answerCallbackQuery(callback.id, "Afgewezen");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Registratie afgewezen");
		} else if (data.startsWith("email_archive:")) {
			const id = Number(data.split(":")[1]);
			sqlite
				.prepare("UPDATE messages SET read_at = ? WHERE id = ?")
				.run(Math.floor(Date.now() / 1000), id);
			await answerCallbackQuery(callback.id, "Gearchiveerd");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Email gearchiveerd");
		} else if (data.startsWith("email_reply:")) {
			const id = Number(data.split(":")[1]);
			const msg = sqlite
				.prepare("SELECT sender_email, subject FROM messages WHERE id = ?")
				.get(id) as { sender_email: string; subject: string } | undefined;
			if (msg) {
				// Store context for reply tracking in DB
				storeReplyContext(chatId, "email", id);
				await sendTelegram(
					`Typ je antwoord op de email van <b>${escapeHtml(msg.sender_email)}</b>:\n<i>(Onderwerp: ${escapeHtml(msg.subject)})</i>`,
				);
			}
			await answerCallbackQuery(callback.id, "Typ je antwoord hieronder");
		} else if (data.startsWith("feed_approve:")) {
			const id = Number(data.split(":")[1]);
			await handleFeedApprove(id);
			await answerCallbackQuery(callback.id, "Goedgekeurd");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Goedgekeurd");
		} else if (data.startsWith("feed_reject:")) {
			const id = Number(data.split(":")[1]);
			db.update(feedItems)
				.set({ status: "rejected", decidedAt: new Date() })
				.where(and(eq(feedItems.id, id), eq(feedItems.status, "pending")))
				.run();
			await answerCallbackQuery(callback.id, "Afgewezen");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Afgewezen");
		} else if (data.startsWith("content_approve:")) {
			const [, type, idStr] = data.split(":");
			const id = Number(idStr);
			if (type === "event") {
				db.update(events)
					.set({ status: "published", updatedAt: new Date() })
					.where(eq(events.id, id))
					.run();
			} else {
				db.update(entityNews)
					.set({ status: "published", publishedAt: new Date(), updatedAt: new Date() })
					.where(eq(entityNews.id, id))
					.run();
				const news = db
					.select({ slug: entityNews.slug })
					.from(entityNews)
					.where(eq(entityNews.id, id))
					.get();
				if (news?.slug) {
					void notifyPublished({ type: "nieuws", slug: news.slug, publishedAt: new Date() });
				}
			}
			await answerCallbackQuery(callback.id, "Gepubliceerd");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Gepubliceerd");
		} else if (data.startsWith("content_reject:")) {
			const [, type, idStr] = data.split(":");
			const id = Number(idStr);
			if (type === "event") {
				db.update(events)
					.set({ status: "draft", updatedAt: new Date() })
					.where(eq(events.id, id))
					.run();
			} else {
				db.update(entityNews)
					.set({ status: "draft", updatedAt: new Date() })
					.where(eq(entityNews.id, id))
					.run();
			}
			await answerCallbackQuery(callback.id, "Afgewezen");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Afgewezen");
		} else if (data.startsWith("social_done:")) {
			const [, week, post] = data.split(":");
			await answerCallbackQuery(callback.id, "Genoteerd als gepubliceerd!");
			if (chatId && messageId) {
				const original = callback.message?.text ?? "";
				await editMessageText(
					chatId,
					messageId,
					`\u2705 <b>Gepubliceerd</b> \u2014 Week ${week}, Post ${post}/5\n\n${escapeHtml(original.split("\n").slice(1, 4).join(" ").trim())}`,
				);
			}
		} else if (data.startsWith("social_skip:")) {
			const [, week, post] = data.split(":");
			await answerCallbackQuery(callback.id, "Overgeslagen");
			if (chatId && messageId) {
				const original = callback.message?.text ?? "";
				await editMessageText(
					chatId,
					messageId,
					`\u23ED\uFE0F <b>Overgeslagen</b> \u2014 Week ${week}, Post ${post}/5\n\n${escapeHtml(original.split("\n").slice(1, 4).join(" ").trim())}`,
				);
			}
		} else if (data.startsWith("claim_approve:")) {
			const claimId = Number(data.split(":")[1]);
			await handleClaimApprove(claimId);
			await answerCallbackQuery(callback.id, "Claim goedgekeurd");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Claim goedgekeurd");
		} else if (data.startsWith("claim_reject:")) {
			const claimId = Number(data.split(":")[1]);
			await handleClaimReject(claimId);
			await answerCallbackQuery(callback.id, "Claim afgewezen");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Claim afgewezen");
		} else if (data.startsWith("report_progress:")) {
			const reportId = Number(data.split(":")[1]);
			sqlite
				.prepare("UPDATE business_reports SET status = 'in_progress' WHERE id = ?")
				.run(reportId);
			await answerCallbackQuery(callback.id, "Status: in behandeling");
			if (chatId && messageId)
				await editMessageText(chatId, messageId, "Melding in behandeling genomen");
		} else if (data.startsWith("report_archive:")) {
			const reportId = Number(data.split(":")[1]);
			sqlite
				.prepare("UPDATE business_reports SET status = 'dismissed', resolved_at = ? WHERE id = ?")
				.run(Math.floor(Date.now() / 1000), reportId);
			await answerCallbackQuery(callback.id, "Melding afgehandeld");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Melding afgehandeld");
		} else if (data.startsWith("feedback_archive:")) {
			const feedbackId = Number(data.split(":")[1]);
			sqlite.prepare("UPDATE feedback SET status = 'afgehandeld' WHERE id = ?").run(feedbackId);
			await answerCallbackQuery(callback.id, "Feedback afgehandeld");
			if (chatId && messageId) await editMessageText(chatId, messageId, "Feedback afgehandeld");
		} else if (data.startsWith("msg_reply:")) {
			const convId = Number(data.split(":")[1]);
			const conv = sqlite
				.prepare("SELECT subject, participant_one FROM conversations WHERE id = ?")
				.get(convId) as { subject: string; participant_one: number } | undefined;
			if (conv) {
				const userName =
					(
						sqlite
							.prepare("SELECT name FROM profile_users WHERE id = ?")
							.get(conv.participant_one) as { name: string } | undefined
					)?.name ?? "Onbekend";
				storeReplyContext(chatId, "conversation", convId);
				await sendTelegram(
					`Typ je antwoord aan <b>${escapeHtml(userName)}</b>:\n<i>(Onderwerp: ${escapeHtml(conv.subject)})</i>`,
				);
			}
			await answerCallbackQuery(callback.id, "Typ je antwoord hieronder");
		} else if (data.startsWith("user_msg_reply:")) {
			// User-reply-flow: verifieer dat deze Telegram-chat gekoppeld is
			// aan een user die ook daadwerkelijk participant is van het gesprek.
			// Zonder deze check kan een doorgestuurde notificatie leiden tot
			// ongeautoriseerde posts.
			const convId = Number(data.split(":")[1]);
			const userId = getProfileUserByChatId(Number(chatId));
			if (userId === null) {
				await answerCallbackQuery(callback.id, "Telegram niet gekoppeld");
				await sendTelegramToChat(
					chatId,
					"Deze Telegram is niet (meer) gekoppeld aan een OidK-profiel.",
				);
			} else {
				const conv = sqlite
					.prepare(
						"SELECT id, subject, participant_one, participant_two FROM conversations WHERE id = ?",
					)
					.get(convId) as
					| {
							id: number;
							subject: string;
							participant_one: number;
							participant_two: number;
					  }
					| undefined;
				if (!conv || (conv.participant_one !== userId && conv.participant_two !== userId)) {
					await answerCallbackQuery(callback.id, "Geen toegang tot dit gesprek");
					await sendTelegramToChat(chatId, "Je bent geen deelnemer van dit gesprek.");
				} else {
					storeReplyContext(chatId, "conversation_user", convId);
					await sendTelegramToChat(
						chatId,
						`Typ je antwoord:\n<i>(Onderwerp: ${escapeHtml(conv.subject)})</i>`,
					);
					await answerCallbackQuery(callback.id, "Typ je antwoord hieronder");
				}
			}
		}
	} catch (err) {
		console.error("Telegram webhook error:", err);
		await answerCallbackQuery(callback.id, "Fout bij verwerking");
	}

	return NextResponse.json({ ok: true });
}

async function handleFeedApprove(feedItemId: number) {
	const item = db.select().from(feedItems).where(eq(feedItems.id, feedItemId)).get();
	if (!item || item.status !== "pending") return;

	const source = db.select().from(feedSources).where(eq(feedSources.id, item.feedSourceId)).get();
	const slug = `${generateSlug(item.title)}-${Date.now()}`;
	const rawData = item.rawData ? JSON.parse(item.rawData) : {};
	const gemeenteSlug =
		rawData.gemeenteSlug || detectGemeente(item.eventLocation || item.description || item.title);

	let targetId: number;

	if (item.targetType === "event") {
		const result = db
			.insert(events)
			.values({
				entityType:
					(source?.entityType as "business" | "association" | "gemeente") ?? "association",
				entityId: source?.entityId ?? 0,
				title: item.title,
				slug,
				description: item.description || "",
				location: item.eventLocation,
				startDate: item.eventStartDate || new Date(),
				endDate: item.eventEndDate,
				imageUrl: item.imageUrl,
				status: "published",
				createdBy: 0,
				isExternal: true,
				externalUrl: item.externalUrl,
				gemeenteSlug,
			})
			.run();
		targetId = Number(result.lastInsertRowid);
	} else {
		const result = db
			.insert(entityNews)
			.values({
				entityType:
					(source?.entityType as "business" | "association" | "gemeente") ?? "association",
				entityId: source?.entityId ?? 0,
				title: item.title,
				slug,
				content: item.content || item.description || "",
				imageUrl: item.imageUrl,
				publishedAt: new Date(),
				createdBy: 0,
				status: "published",
				isExternal: true,
				externalUrl: item.externalUrl,
			})
			.run();
		targetId = Number(result.lastInsertRowid);
	}

	db.update(feedItems)
		.set({ status: "approved", decidedAt: new Date(), targetId })
		.where(eq(feedItems.id, feedItemId))
		.run();

	if (item.targetType === "news") {
		void notifyPublished({ type: "nieuws", slug, publishedAt: new Date() });
	}
}

async function handleClaimApprove(claimId: number) {
	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim || claim.status !== "pending") return;

	db.update(claims)
		.set({ status: "approved", decidedAt: new Date() })
		.where(eq(claims.id, claimId))
		.run();

	// Set claimedBy on the entity
	if (claim.entityType === "business") {
		db.update(businesses)
			.set({ claimedBy: claim.claimantId, updatedAt: new Date() })
			.where(eq(businesses.id, claim.entityId))
			.run();
	} else if (claim.entityType === "association") {
		db.update(associations)
			.set({ claimedBy: claim.claimantId, updatedAt: new Date() })
			.where(eq(associations.id, claim.entityId))
			.run();
	} else if (claim.entityType === "gemeente") {
		db.update(gemeenten)
			.set({ claimedBy: claim.claimantId, updatedAt: new Date() })
			.where(eq(gemeenten.id, claim.entityId))
			.run();
	}

	// Notify claimant via email
	const user = db
		.select({ email: profileUsers.email, name: profileUsers.name })
		.from(profileUsers)
		.where(eq(profileUsers.id, claim.claimantId))
		.get();
	if (user?.email) {
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendClaimApprovedEmail(user.email, entityName).catch(() => {});
	}

	// Send welcome message in inbox from admin
	try {
		const now = Math.floor(Date.now() / 1000);
		const welcomeSubject = "Welkom bij Ondernemen in de Kempen!";
		const welcomeBody =
			"Welkom! Leuk dat je je profiel hebt geclaimd op Ondernemen in de Kempen.\n\nIk ben Richard, de beheerder van dit platform. Mocht je vragen hebben over je profiel, de bedrijvengids of het platform, dan kun je me hier direct bereiken.\n\nSucces met je profiel!";
		const convResult = sqlite
			.prepare(
				"INSERT INTO conversations (subject, participant_one, participant_two, is_admin_thread, last_message_at, status, created_at) VALUES (?, ?, 0, 1, ?, 'active', ?)",
			)
			.run(welcomeSubject, claim.claimantId, now, now);
		const conversationId = Number(convResult.lastInsertRowid);
		sqlite
			.prepare(
				"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, 0, ?, ?)",
			)
			.run(conversationId, welcomeBody, now);
	} catch (err) {
		console.error("[CLAIMS] Failed to create welcome message:", err);
	}

	// If this is a manager claim, send the agency notification email to the client
	if (claim.managementType === "manager" && claim.clientEmail) {
		const agencyName = user?.name ?? "Onbekend";
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendAgencyNotificationEmail(claim.clientEmail, agencyName, entityName, claimId).catch(() => {});
		db.update(claims).set({ clientNotifiedAt: new Date() }).where(eq(claims.id, claimId)).run();
	}
}

async function handleClaimReject(claimId: number) {
	const claim = db.select().from(claims).where(eq(claims.id, claimId)).get();
	if (!claim || claim.status !== "pending") return;

	db.update(claims)
		.set({ status: "rejected", decidedAt: new Date() })
		.where(eq(claims.id, claimId))
		.run();

	// Notify claimant via email
	const user = db
		.select({ email: profileUsers.email })
		.from(profileUsers)
		.where(eq(profileUsers.id, claim.claimantId))
		.get();
	if (user?.email) {
		const entityName = getEntityName(claim.entityType, claim.entityId);
		sendClaimRejectedEmail(user.email, entityName).catch(() => {});
	}
}

async function handleRegApprove(businessId: number) {
	const biz = db.select().from(businesses).where(eq(businesses.id, businessId)).get();
	if (!biz || biz.status !== "pending") return;

	db.update(businesses)
		.set({ status: "active", approvedAt: new Date(), updatedAt: new Date() })
		.where(eq(businesses.id, businessId))
		.run();

	rebuildFts();
	revalidatePath("/bedrijvengids");
	revalidatePath("/");
}

// DB-backed reply context helpers (replaces in-memory Map)

function storeReplyContext(
	chatId: number,
	contextType: "conversation" | "conversation_user" | "email" | "report",
	contextId: number,
): void {
	const now = Math.floor(Date.now() / 1000);
	const expiresAt = now + 30 * 60; // 30-minute expiry
	// Remove any existing context for this chat first
	sqlite.prepare("DELETE FROM telegram_reply_contexts WHERE telegram_chat_id = ?").run(chatId);
	sqlite
		.prepare(
			"INSERT INTO telegram_reply_contexts (telegram_chat_id, context_type, context_id, created_at, expires_at) VALUES (?, ?, ?, ?, ?)",
		)
		.run(chatId, contextType, contextId, now, expiresAt);
}

function getReplyContext(
	chatId: number,
): { id: number; contextType: string; contextId: number } | undefined {
	const now = Math.floor(Date.now() / 1000);
	// Clean up expired contexts
	sqlite.prepare("DELETE FROM telegram_reply_contexts WHERE expires_at < ?").run(now);
	// Get the most recent valid context for this chat
	return sqlite
		.prepare(
			"SELECT id, context_type as contextType, context_id as contextId FROM telegram_reply_contexts WHERE telegram_chat_id = ? AND expires_at > ? ORDER BY created_at DESC LIMIT 1",
		)
		.get(chatId, now) as { id: number; contextType: string; contextId: number } | undefined;
}

function consumeReplyContext(contextId: number): void {
	sqlite.prepare("DELETE FROM telegram_reply_contexts WHERE id = ?").run(contextId);
}

async function handleReplyMessage(message: {
	chat: { id: number };
	text: string;
	reply_to_message?: { message_id: number };
}) {
	const chatId = message.chat.id;
	const replyCtx = getReplyContext(chatId);
	if (!replyCtx) return;

	// Consume the context (single-use)
	consumeReplyContext(replyCtx.id);

	if (replyCtx.contextType === "conversation" || replyCtx.contextType === "conversation_user") {
		const conv = sqlite
			.prepare(
				"SELECT id, subject, participant_one, participant_two FROM conversations WHERE id = ?",
			)
			.get(replyCtx.contextId) as
			| {
					id: number;
					subject: string;
					participant_one: number;
					participant_two: number;
			  }
			| undefined;
		if (!conv) return;

		// De callback-origin bepaalt de rol, niet de chat-ID. Zo kan een account
		// dat zowel admin-chat is ALS gekoppeld als profielgebruiker, per klik
		// kiezen in welke hoedanigheid wordt geantwoord (admin msg_reply vs
		// user_msg_reply).
		const isUserContext = replyCtx.contextType === "conversation_user";
		let senderId: number;
		if (!isUserContext) {
			// Admin-originated reply (msg_reply button — alleen verstuurd naar
			// ADMIN_CHAT_ID). Defense-in-depth: weiger als de chat toch niet de
			// admin-chat blijkt (bv. gerepareerd callback via andere client).
			if (ADMIN_CHAT_ID === undefined || String(chatId) !== ADMIN_CHAT_ID) {
				await sendTelegramToChat(chatId, "Niet geautoriseerd voor admin-antwoord.");
				return;
			}
			senderId = 0;
		} else {
			// User-originated reply (user_msg_reply button). Verifieer koppeling
			// + participantschap + actieve claim — PRD §3.1.6.
			const resolved = getProfileUserByChatId(Number(chatId));
			if (resolved === null) {
				await sendTelegramToChat(chatId, "Je Telegram-koppeling is niet (meer) actief.");
				return;
			}
			if (conv.participant_one !== resolved && conv.participant_two !== resolved) {
				await sendTelegramToChat(chatId, "Je bent geen deelnemer van dit gesprek.");
				return;
			}
			const hasClaim = sqlite
				.prepare("SELECT 1 FROM claims WHERE claimant_id = ? AND status = 'approved' LIMIT 1")
				.get(resolved) as { 1: number } | undefined;
			if (!hasClaim) {
				await sendTelegramToChat(
					chatId,
					"Je kunt geen bericht versturen zonder geverifieerd profiel.",
				);
				return;
			}
			senderId = resolved;
		}

		const now = Math.floor(Date.now() / 1000);

		sqlite
			.prepare(
				"INSERT INTO conversation_messages (conversation_id, sender_id, body, created_at) VALUES (?, ?, ?, ?)",
			)
			.run(conv.id, senderId, message.text, now);

		sqlite.prepare("UPDATE conversations SET last_message_at = ? WHERE id = ?").run(now, conv.id);

		// Bepaal wie de ontvanger is (andere participant).
		const recipientParticipant =
			conv.participant_one === senderId ? conv.participant_two : conv.participant_one;

		const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

		if (recipientParticipant === 0) {
			// User reply aan admin — stuur admin-Telegram (hetzelfde patroon als
			// wanneer de user via de web-form had gereageerd).
			const senderName =
				(
					sqlite.prepare("SELECT name FROM profile_users WHERE id = ?").get(senderId) as
						| { name: string }
						| undefined
				)?.name ?? "Profiel-gebruiker";
			await sendTelegram(
				[
					"<b>Nieuw bericht</b> van profiel-gebruiker (via Telegram)",
					"",
					`<b>Van:</b> ${escapeHtml(senderName)}`,
					`<b>Onderwerp:</b> ${escapeHtml(conv.subject)}`,
					`<b>Bericht:</b> ${escapeHtml(message.text.slice(0, 300))}`,
				].join("\n"),
				{
					inline_keyboard: [
						[{ text: "Beantwoorden", callback_data: `msg_reply:${conv.id}` }],
						[{ text: "Bekijk in admin", url: `${BASE_URL}/admin/berichten` }],
					],
				},
			);
		} else {
			// User-to-user OF admin-reply aan user: notificeer ontvanger via email
			// + Telegram (als gekoppeld).
			const recipient = sqlite
				.prepare("SELECT email, name FROM profile_users WHERE id = ?")
				.get(recipientParticipant) as { email: string | null; name: string } | undefined;
			const senderName = !isUserContext
				? "Richard - OidK"
				: ((
						sqlite.prepare("SELECT name FROM profile_users WHERE id = ?").get(senderId) as
							| { name: string }
							| undefined
					)?.name ?? "Onbekend");
			if (recipient?.email) {
				const convUrl = `${BASE_URL}/profiel/berichten/${conv.id}`;
				const { sendNewMessageEmail } = await import("@/lib/email/transactional");
				sendNewMessageEmail(
					recipient.email,
					senderName,
					conv.subject,
					message.text.slice(0, 200),
					convUrl,
				).catch(() => {});
			}
			notifyUserOfNewMessage({
				recipientUserId: recipientParticipant,
				senderName,
				subject: conv.subject,
				bodyPreview: message.text.slice(0, 200),
				conversationId: conv.id,
			}).catch(() => {});
		}

		await sendTelegramToChat(chatId, "Bericht verzonden.");
		return;
	}

	if (replyCtx.contextType === "email") {
		// Look up the original email message details
		const msg = sqlite
			.prepare("SELECT sender_email, subject FROM messages WHERE id = ?")
			.get(replyCtx.contextId) as { sender_email: string; subject: string } | undefined;
		if (!msg) return;

		const reSubject = msg.subject.startsWith("Re: ") ? msg.subject : `Re: ${msg.subject}`;

		const html = wrapTemplate(`<p>${message.text.replace(/\n/g, "<br>")}</p>`, {});

		const sent = await sendEmail(msg.sender_email, reSubject, html);

		if (sent) {
			// Store outgoing message in DB
			sqlite
				.prepare(
					"INSERT INTO messages (entity_type, entity_id, direction, subject, body, email_sent, created_at) VALUES ('business', 0, 'outgoing', ?, ?, 1, ?)",
				)
				.run(reSubject, message.text, Math.floor(Date.now() / 1000));

			await sendTelegram(`Email verzonden naar <b>${escapeHtml(msg.sender_email)}</b>`);
		} else {
			await sendTelegram("Email verzenden mislukt. Controleer de SMTP-instellingen.");
		}
	}
	// Future context types (conversation, report) can be handled here
}

const ADMIN_CHAT_ID = process.env.TELEGRAM_CHAT_ID;

// biome-ignore lint/suspicious/noExplicitAny: Telegram message object
async function handleBotCommand(message: any) {
	const text = message.text?.trim() ?? "";
	const chatId = message.chat?.id;
	const username = message.from?.username ?? null;
	if (!chatId) return;

	const isAdmin = ADMIN_CHAT_ID !== undefined && String(chatId) === ADMIN_CHAT_ID;

	// /start link_<token> — koppel chat aan profile_user
	if (text.startsWith("/start link_")) {
		const token = text.slice("/start link_".length).trim();
		if (!token) {
			await sendTelegramToChat(chatId, "Ongeldige koppellink. Genereer een nieuwe via je profiel.");
			return;
		}

		const userId = validateAndUseLinkToken(token);
		if (userId === null) {
			await sendTelegramToChat(
				chatId,
				'Koppellink is verlopen of al gebruikt. Genereer een nieuwe via <a href="https://www.ondernemenindekempen.nl/profiel/instellingen">je profiel</a>.',
			);
			return;
		}

		linkTelegramToUser(userId, Number(chatId), username);

		await sendTelegramToChat(
			chatId,
			[
				"<b>Welkom! Je Telegram is gekoppeld aan je OidK-profiel.</b>",
				"",
				"Vanaf nu:",
				"• Krijg je direct een seintje wanneer er een nieuw bericht in je inbox staat",
				"• Kun je met de <b>Beantwoorden</b>-knop meteen terugschrijven zonder naar de site te gaan",
				"• Zie je direct afzender + onderwerp — dus je weet meteen waar het over gaat",
				"",
				"<b>Handig om te weten:</b>",
				"/berichten — overzicht van ongelezen berichten + laatste gesprekken",
				"/help — alle beschikbare commando's",
				"/unlink — koppeling verwijderen",
				"",
				'Je inbox op de site: <a href="https://www.ondernemenindekempen.nl/profiel/berichten">profiel/berichten</a>',
				"",
				"Vragen? Typ /help.",
			].join("\n"),
		);
		return;
	}

	if (text === "/start" || text === "/help") {
		if (isAdmin) {
			const adminHelp = [
				"<b>Ondernemen in de Kempen Bot — admin</b>",
				"",
				"Beschikbare commando's:",
				"/stats — Statistieken vandaag",
				"/pending — Openstaande items",
				"/berichten — Ongelezen inbox-berichten",
				"/help — Dit overzicht",
				"",
				"Je ontvangt automatisch meldingen bij:",
				"- Nieuwe aanmeldingen (met goedkeur/afwijs knoppen)",
				"- Claims op bedrijfsprofielen",
				"- Inkomende e-mails (met volledige inhoud)",
				"- Feed items (met goedkeur/afwijs knoppen)",
				"- Profiel bewerkingen",
				"- Nieuwsbrief inschrijvingen",
			].join("\n");
			await sendTelegram(adminHelp);
		} else {
			const userHelp = [
				"<b>Ondernemen in de Kempen Bot</b>",
				"",
				"Commando's:",
				"/berichten — Je ongelezen berichten + laatste gesprekken",
				"/link — Hoe koppel ik mijn account?",
				"/unlink — Verwijder koppeling",
				"/help — Dit overzicht",
				"",
				"Nog niet gekoppeld? Typ /link voor instructies.",
			].join("\n");
			await sendTelegramToChat(chatId, userHelp);
		}
		return;
	}

	if (text === "/unlink") {
		if (isAdmin) {
			await sendTelegram(
				"/unlink is alleen voor gekoppelde gebruikers. Als admin blijft u verbonden.",
			);
			return;
		}
		const userId = getProfileUserByChatId(Number(chatId));
		if (userId === null) {
			await sendTelegramToChat(chatId, "Je hebt geen actieve koppeling.");
			return;
		}
		unlinkTelegram(userId);
		await sendTelegramToChat(chatId, "Koppeling verwijderd.");
		return;
	}

	// /link — instructies voor niet-admin om te koppelen (admin zelf
	// heeft deze flow nooit nodig, die is al via TELEGRAM_CHAT_ID admin).
	if (text === "/link") {
		await sendTelegramToChat(
			chatId,
			[
				"Koppel je Telegram aan je OidK-profiel:",
				"",
				"1. Log in op https://www.ondernemenindekempen.nl/profiel/login",
				"2. Ga naar Instellingen",
				'3. Klik op "Koppel Telegram"',
				"",
				"Na koppelen ontvang je hier meldingen bij nieuwe berichten.",
			].join("\n"),
		);
		return;
	}

	// /berichten — overzicht ongelezen + recente gesprekken
	if (text === "/berichten") {
		if (isAdmin) {
			// Admin: toon totaal aantal ongelezen over alle gesprekken
			const adminUnread = sqlite
				.prepare(
					"SELECT count(*) as c FROM conversation_messages WHERE sender_id != 0 AND read_at IS NULL",
				)
				.get() as { c: number };
			await sendTelegram(
				[
					`<b>Openstaande inbox</b>: ${adminUnread.c} ongelezen bericht(en)`,
					"",
					`<a href="https://www.ondernemenindekempen.nl/admin/berichten">Bekijk in admin</a>`,
				].join("\n"),
			);
			return;
		}

		const userId = getProfileUserByChatId(Number(chatId));
		if (userId === null) {
			await sendTelegramToChat(
				chatId,
				"Je moet je Telegram eerst koppelen aan je OidK-profiel. Typ /link voor instructies.",
			);
			return;
		}

		const unread = sqlite
			.prepare(
				`SELECT count(*) as c
				 FROM conversation_messages cm
				 JOIN conversations c ON c.id = cm.conversation_id
				 WHERE (c.participant_one = ? OR c.participant_two = ?)
				 AND cm.sender_id != ?
				 AND cm.read_at IS NULL`,
			)
			.get(userId, userId, userId) as { c: number };

		const latest = sqlite
			.prepare(
				`SELECT c.id, c.subject, c.last_message_at, c.participant_one, c.participant_two, c.is_admin_thread
				 FROM conversations c
				 WHERE (c.participant_one = ? OR c.participant_two = ?)
				 ORDER BY c.last_message_at DESC
				 LIMIT 5`,
			)
			.all(userId, userId) as Array<{
			id: number;
			subject: string;
			last_message_at: number;
			participant_one: number;
			participant_two: number;
			is_admin_thread: number;
		}>;

		const lines = [
			"<b>Je gesprekken</b>",
			unread.c > 0 ? `${unread.c} ongelezen bericht(en)` : "Geen ongelezen berichten.",
			"",
		];

		if (latest.length === 0) {
			lines.push("<i>Nog geen gesprekken.</i>");
		} else {
			lines.push("<b>Laatste 5:</b>");
			for (const conv of latest) {
				const otherId =
					conv.participant_one === userId ? conv.participant_two : conv.participant_one;
				const otherName =
					otherId === 0
						? "Richard - OidK"
						: ((
								sqlite.prepare("SELECT name FROM profile_users WHERE id = ?").get(otherId) as
									| { name: string }
									| undefined
							)?.name ?? "Onbekend");
				lines.push(
					`• <a href="https://www.ondernemenindekempen.nl/profiel/berichten/${conv.id}">${escapeHtml(conv.subject)}</a> — ${escapeHtml(otherName)}`,
				);
			}
		}

		await sendTelegramToChat(chatId, lines.join("\n"));
		return;
	}

	// Admin-only commando's
	if (text === "/stats") {
		if (isAdmin) await sendTelegram(buildStatsMessage());
		return;
	}
	if (text === "/pending") {
		if (isAdmin) await sendTelegram(buildPendingMessage());
		return;
	}
}
