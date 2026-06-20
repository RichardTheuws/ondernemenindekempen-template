import { getTrafficSourceBreakdown } from "@/lib/analytics";
import { db, sqlite } from "@/lib/db";
import {
	events,
	articles,
	businesses,
	claims,
	entityNews,
	feedItems,
	gemeenten as gemeentenTable,
	subscribers,
} from "@/lib/db/schema";
import { desc, eq, sql } from "drizzle-orm";

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const BASE_URL = "https://www.ondernemenindekempen.nl";

/**
 * Send a Telegram message to a specific chat. Silently fails if the bot token
 * is missing. Returns the Telegram message_id on success (for reply tracking).
 *
 * Use this voor user-notificaties (link-flow, inbox-berichten) waar elke
 * gebruiker z'n eigen chat_id heeft. Voor admin-notificaties: gebruik de
 * `sendTelegram` wrapper — die vult automatisch het admin-chat_id uit env in.
 */
export async function sendTelegramToChat(
	chatId: string | number,
	message: string,
	replyMarkup?: object,
): Promise<number | undefined> {
	if (!TELEGRAM_BOT_TOKEN) return undefined;

	try {
		const res = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				chat_id: chatId,
				text: message,
				parse_mode: "HTML",
				...(replyMarkup ? { reply_markup: replyMarkup } : {}),
			}),
		});
		const data = await res.json();
		return data.result?.message_id;
	} catch {
		console.error("Telegram notification failed");
		return undefined;
	}
}

/**
 * Send a Telegram notification to admin (Richard). Silently no-ops als
 * TELEGRAM_CHAT_ID niet gezet is — bestaand gedrag, ~20 callers.
 */
async function sendTelegram(message: string, replyMarkup?: object): Promise<number | undefined> {
	if (!TELEGRAM_CHAT_ID) return undefined;
	return sendTelegramToChat(TELEGRAM_CHAT_ID, message, replyMarkup);
}

/**
 * Answer a Telegram callback query to confirm button press.
 */
export async function answerCallbackQuery(callbackQueryId: string, text: string): Promise<void> {
	if (!TELEGRAM_BOT_TOKEN) return;

	try {
		await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/answerCallbackQuery`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({ callback_query_id: callbackQueryId, text }),
		});
	} catch {
		console.error("Telegram answerCallbackQuery failed");
	}
}

/**
 * Edit a Telegram message text (removes inline keyboard too).
 */
export async function editMessageText(
	chatId: string | number,
	messageId: number,
	text: string,
): Promise<void> {
	if (!TELEGRAM_BOT_TOKEN) return;

	try {
		await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/editMessageText`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify({
				chat_id: chatId,
				message_id: messageId,
				text,
				parse_mode: "HTML",
			}),
		});
	} catch {
		console.error("Telegram editMessageText failed");
	}
}

const ADMIN_LINKS: Record<string, string> = {
	business: "/admin/bedrijven",
	association: "/admin/verenigingen",
	gemeente: "/admin/gemeenten-beheer",
};

/**
 * Notify admin of a new business registration.
 */
export async function notifyNewRegistration(business: {
	id: number;
	name: string;
	contactPerson: string;
	city: string;
	phone: string;
	email: string;
}): Promise<void> {
	const message = [
		"<b>Nieuwe aanmelding</b> op Ondernemen in de Kempen",
		"",
		`<b>Bedrijf:</b> ${escapeHtml(business.name)}`,
		`<b>Contact:</b> ${escapeHtml(business.contactPerson)}`,
		`<b>Plaats:</b> ${escapeHtml(business.city)}`,
		`<b>Telefoon:</b> ${escapeHtml(business.phone)}`,
		`<b>E-mail:</b> ${escapeHtml(business.email)}`,
	].join("\n");

	await sendTelegram(message, {
		inline_keyboard: [
			[
				{ text: "Goedkeuren", callback_data: `reg_approve:${business.id}` },
				{ text: "Afwijzen", callback_data: `reg_reject:${business.id}` },
			],
			[{ text: "Bekijk in admin", url: `${BASE_URL}/admin/aanmeldingen` }],
		],
	});
}

/**
 * Notify admin when someone creates a profile account (for claiming).
 */
export async function notifyProfileRegistration(user: {
	name: string;
	phone: string;
	email: string;
}): Promise<void> {
	const message = [
		"<b>Nieuw profiel-account</b> aangemaakt",
		"",
		`<b>Naam:</b> ${escapeHtml(user.name)}`,
		`<b>Telefoon:</b> ${escapeHtml(user.phone)}`,
		`<b>E-mail:</b> ${escapeHtml(user.email)}`,
		"",
		"<i>Wacht op claim-verzoek...</i>",
	].join("\n");

	await sendTelegram(message);
}

/**
 * Notify admin of a new claim request (with approve/reject buttons + admin link).
 */
export async function notifyNewClaim(claim: {
	claimId: number;
	entityType: string;
	entityName: string;
	claimantName: string;
	claimantPhone: string;
}): Promise<void> {
	const message = [
		"<b>Nieuwe claim</b> op Ondernemen in de Kempen",
		"",
		`<b>Type:</b> ${escapeHtml(claim.entityType)}`,
		`<b>Entiteit:</b> ${escapeHtml(claim.entityName)}`,
		`<b>Claimant:</b> ${escapeHtml(claim.claimantName)}`,
		`<b>Telefoon:</b> ${escapeHtml(claim.claimantPhone)}`,
	].join("\n");

	await sendTelegram(message, {
		inline_keyboard: [
			[
				{ text: "Goedkeuren", callback_data: `claim_approve:${claim.claimId}` },
				{ text: "Afwijzen", callback_data: `claim_reject:${claim.claimId}` },
			],
			[{ text: "Bekijk in admin", url: `${BASE_URL}/admin/claims` }],
		],
	});
}

/**
 * Notify admin of a profile edit by a claimed profile owner.
 */
export async function notifyProfileEdit(edit: {
	entityType?: string;
	entityName: string;
	userName: string;
	fieldName: string;
}): Promise<void> {
	const adminLink = ADMIN_LINKS[edit.entityType ?? "business"] ?? "/admin/bedrijven";
	const message = [
		"<b>Profiel bewerkt</b> op Ondernemen in de Kempen",
		"",
		`<b>Entiteit:</b> ${escapeHtml(edit.entityName)}`,
		`<b>Door:</b> ${escapeHtml(edit.userName)}`,
		`<b>Veld:</b> ${escapeHtml(edit.fieldName)}`,
	].join("\n");

	await sendTelegram(message, {
		inline_keyboard: [[{ text: "Bekijk in admin", url: `${BASE_URL}${adminLink}` }]],
	});
}

/**
 * Notify admin of new news or event publication.
 */
export async function notifyNewContent(content: {
	type: "nieuws" | "evenement";
	title: string;
	entityName: string;
	userName: string;
}): Promise<void> {
	const label = content.type === "nieuws" ? "Nieuwsbericht" : "Evenement";
	const message = [
		`<b>Nieuw ${label.toLowerCase()}</b> op Ondernemen in de Kempen`,
		"",
		`<b>Titel:</b> ${escapeHtml(content.title)}`,
		`<b>Door:</b> ${escapeHtml(content.entityName)} (${escapeHtml(content.userName)})`,
	].join("\n");

	await sendTelegram(message, {
		inline_keyboard: [[{ text: "Bekijk in admin", url: `${BASE_URL}/admin` }]],
	});
}

/**
 * Notify admin of pending content from profile user (with inline approve/reject buttons).
 */
export async function notifyPendingContent(content: {
	type: "event" | "news";
	id: number;
	title: string;
	entityName: string;
	userName: string;
}): Promise<void> {
	const label = content.type === "event" ? "Evenement" : "Nieuwsbericht";
	const message = [
		`<b>Nieuw ${label.toLowerCase()} (wacht op goedkeuring)</b>`,
		"",
		`<b>Titel:</b> ${escapeHtml(content.title)}`,
		`<b>Door:</b> ${escapeHtml(content.entityName)} (${escapeHtml(content.userName)})`,
	].join("\n");

	const replyMarkup = {
		inline_keyboard: [
			[
				{ text: "Publiceren", callback_data: `content_approve:${content.type}:${content.id}` },
				{ text: "Afwijzen", callback_data: `content_reject:${content.type}:${content.id}` },
			],
		],
	};

	await sendTelegram(message, replyMarkup);
}

/**
 * Notify admin of pending feed items (with inline approve/reject buttons).
 */
export async function notifyPendingFeedItem(item: {
	feedItemId: number;
	title: string;
	sourceName: string;
	targetType: "event" | "news";
	description?: string;
}): Promise<void> {
	const typeLabel = item.targetType === "event" ? "Evenement" : "Nieuws";
	const lines = [
		`<b>Feed item (${typeLabel})</b> wacht op goedkeuring`,
		"",
		`<b>Bron:</b> ${escapeHtml(item.sourceName)}`,
		`<b>Titel:</b> ${escapeHtml(item.title)}`,
	];
	if (item.description) {
		lines.push(`<b>Beschrijving:</b> ${escapeHtml(item.description.slice(0, 200))}`);
	}

	const replyMarkup = {
		inline_keyboard: [
			[
				{ text: "Goedkeuren", callback_data: `feed_approve:${item.feedItemId}` },
				{ text: "Afwijzen", callback_data: `feed_reject:${item.feedItemId}` },
			],
			[{ text: "Bekijk wachtrij", url: `${BASE_URL}/admin/feeds/wachtrij` }],
		],
	};

	await sendTelegram(lines.join("\n"), replyMarkup);
}

/**
 * Notify admin of a batch of pending feed items.
 */
export async function notifyPendingFeedBatch(count: number): Promise<void> {
	const message = `<b>${count} nieuwe feed items</b> wachten op goedkeuring.`;

	await sendTelegram(message, {
		inline_keyboard: [[{ text: "Bekijk wachtrij", url: `${BASE_URL}/admin/feeds/wachtrij` }]],
	});
}

/**
 * Notify een gekoppelde profile_user van een nieuw inbox-bericht via Telegram.
 * No-op als de user geen Telegram-koppeling heeft.
 */
export async function notifyUserOfNewMessage(params: {
	recipientUserId: number;
	senderName: string;
	subject: string;
	bodyPreview: string;
	conversationId: number;
}): Promise<void> {
	const link = sqlite
		.prepare("SELECT telegram_chat_id FROM telegram_links WHERE profile_user_id = ?")
		.get(params.recipientUserId) as { telegram_chat_id: number } | undefined;

	if (!link) return;

	const message = [
		`<b>Nieuw bericht</b> van ${escapeHtml(params.senderName)}`,
		"",
		`<b>Onderwerp:</b> ${escapeHtml(params.subject)}`,
		`<b>Bericht:</b> ${escapeHtml(params.bodyPreview)}`,
	].join("\n");

	await sendTelegramToChat(link.telegram_chat_id, message, {
		inline_keyboard: [
			[{ text: "Beantwoorden", callback_data: `user_msg_reply:${params.conversationId}` }],
			[{ text: "Bekijk op OidK", url: `${BASE_URL}/profiel/berichten/${params.conversationId}` }],
		],
	});
}

/**
 * Notify admin that a business owner deleted their business.
 */
export async function notifyBusinessDeletion(info: {
	businessName: string;
	userName: string;
}): Promise<void> {
	const message = [
		"<b>Bedrijf verwijderd</b> door eigenaar",
		"",
		`<b>Bedrijf:</b> ${escapeHtml(info.businessName)}`,
		`<b>Door:</b> ${escapeHtml(info.userName)}`,
	].join("\n");

	await sendTelegram(message);
}

/**
 * Notify admin of a full inbound email with body content and action buttons.
 * Returns the Telegram message_id for reply tracking.
 */
export async function notifyInboundEmail(email: {
	messageId: number;
	from: string;
	to?: string;
	subject: string;
	body: string;
	entityName?: string;
}): Promise<number | undefined> {
	const truncatedBody = email.body.length > 2500 ? `${email.body.slice(0, 2500)}...` : email.body;

	const lines = ["<b>Inkomend e-mailbericht</b>", "", `<b>Van:</b> ${escapeHtml(email.from)}`];
	if (email.to) {
		lines.push(`<b>Aan:</b> ${escapeHtml(email.to)}`);
	}
	lines.push(`<b>Onderwerp:</b> ${escapeHtml(email.subject)}`);
	if (email.entityName) {
		lines.push(`<b>Bedrijf:</b> ${escapeHtml(email.entityName)}`);
	}
	lines.push("", "---", escapeHtml(truncatedBody), "---");

	return sendTelegram(lines.join("\n"), {
		inline_keyboard: [
			[
				{ text: "Beantwoorden", callback_data: `email_reply:${email.messageId}` },
				{ text: "Archiveren", callback_data: `email_archive:${email.messageId}` },
			],
			[{ text: "Bekijk in admin", url: `${BASE_URL}/admin/berichten` }],
		],
	});
}

/**
 * Notify admin of a new newsletter subscriber.
 */
export async function notifyNewSubscriber(info: {
	email: string;
	gemeente?: string;
}): Promise<void> {
	const totalResult = db
		.select({ count: sql<number>`count(*)` })
		.from(subscribers)
		.where(eq(subscribers.status, "active"))
		.get();
	const total = totalResult?.count ?? 0;

	const lines = ["<b>Nieuwe abonnee</b> nieuwsbrief", ""];
	lines.push(`<b>Email:</b> ${escapeHtml(info.email)}`);
	if (info.gemeente) lines.push(`<b>Gemeente:</b> ${escapeHtml(info.gemeente)}`);
	lines.push(`<b>Totaal:</b> ${total} abonnees`);

	await sendTelegram(lines.join("\n"));
}

/**
 * Build and send a daily summary with stats and pending items.
 */
export async function notifyDailySummary(): Promise<void> {
	const today = new Date();
	const todayStr = today.toLocaleDateString("nl-NL", {
		weekday: "long",
		year: "numeric",
		month: "long",
		day: "numeric",
	});

	// Page views today
	const todayStart = Math.floor(
		new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() / 1000,
	);
	const viewsResult = sqlite
		.prepare("SELECT count(*) as c FROM page_views WHERE created_at >= ?")
		.get(todayStart) as { c: number } | undefined;
	const views = viewsResult?.c ?? 0;

	// Unique visitors today
	const uniqueResult = sqlite
		.prepare("SELECT count(DISTINCT session_hash) as c FROM page_views WHERE created_at >= ?")
		.get(todayStart) as { c: number } | undefined;
	const unique = uniqueResult?.c ?? 0;

	// Pending counts
	const pendingRegs =
		db
			.select({ count: sql<number>`count(*)` })
			.from(businesses)
			.where(eq(businesses.status, "pending"))
			.get()?.count ?? 0;
	const pendingClaims =
		db
			.select({ count: sql<number>`count(*)` })
			.from(claims)
			.where(eq(claims.status, "pending"))
			.get()?.count ?? 0;
	const pendingFeeds =
		db
			.select({ count: sql<number>`count(*)` })
			.from(feedItems)
			.where(eq(feedItems.status, "pending"))
			.get()?.count ?? 0;

	const lines = [`<b>Dagelijks overzicht</b> — ${todayStr}`, ""];

	lines.push(`Pageviews: <b>${views}</b>`);
	lines.push(`Unieke bezoekers: <b>${unique}</b>`);
	lines.push("");

	if (pendingRegs + pendingClaims + pendingFeeds > 0) {
		lines.push("<b>Openstaand:</b>");
		if (pendingRegs > 0)
			lines.push(
				`- ${pendingRegs} registratie${pendingRegs > 1 ? "s" : ""} wachten op goedkeuring`,
			);
		if (pendingFeeds > 0) lines.push(`- ${pendingFeeds} feed items in wachtrij`);
		if (pendingClaims > 0)
			lines.push(`- ${pendingClaims} claim${pendingClaims > 1 ? "s" : ""} pending`);
	} else {
		lines.push("Geen openstaande items.");
	}

	await sendTelegram(lines.join("\n"));
}

/**
 * Build stats text for /stats bot command.
 */
export function buildStatsMessage(): string {
	const today = new Date();
	const todayStart = Math.floor(
		new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() / 1000,
	);

	const views =
		(
			sqlite
				.prepare("SELECT count(*) as c FROM page_views WHERE created_at >= ?")
				.get(todayStart) as { c: number } | undefined
		)?.c ?? 0;
	const unique =
		(
			sqlite
				.prepare("SELECT count(DISTINCT session_hash) as c FROM page_views WHERE created_at >= ?")
				.get(todayStart) as { c: number } | undefined
		)?.c ?? 0;
	const totalBiz =
		db
			.select({ count: sql<number>`count(*)` })
			.from(businesses)
			.where(eq(businesses.status, "active"))
			.get()?.count ?? 0;
	const totalSubs =
		db
			.select({ count: sql<number>`count(*)` })
			.from(subscribers)
			.where(eq(subscribers.status, "active"))
			.get()?.count ?? 0;

	// Traffic source breakdown (last 30 days)
	const trafficStats = getTrafficSourceBreakdown(30);

	const SOURCE_LABELS: Record<string, string> = {
		llm_crawler: "LLM crawlers",
		llm_referral: "LLM referrals",
		suspected_llm: "Vermoedelijk LLM",
		search: "Google/Bing",
		social: "Social media",
		referral: "Overige referrals",
		direct: "Direct",
	};

	const lines = [
		"<b>Statistieken vandaag</b>",
		"",
		`Pageviews: <b>${views}</b>`,
		`Unieke bezoekers: <b>${unique}</b>`,
		`Actieve bedrijven: <b>${totalBiz.toLocaleString("nl-NL")}</b>`,
		`Nieuwsbrief abonnees: <b>${totalSubs}</b>`,
	];

	if (trafficStats.length > 0) {
		lines.push("", "<b>Verkeersbronnen (30d):</b>");
		for (const stat of trafficStats) {
			const label = SOURCE_LABELS[stat.source] ?? stat.source;
			lines.push(`  ${label}: <b>${stat.count}</b> (${stat.percentage}%)`);
		}
	}

	return lines.join("\n");
}

/**
 * Build pending items text for /pending bot command.
 */
export function buildPendingMessage(): string {
	const pendingRegs =
		db
			.select({ count: sql<number>`count(*)` })
			.from(businesses)
			.where(eq(businesses.status, "pending"))
			.get()?.count ?? 0;
	const pendingClaims =
		db
			.select({ count: sql<number>`count(*)` })
			.from(claims)
			.where(eq(claims.status, "pending"))
			.get()?.count ?? 0;
	const pendingFeeds =
		db
			.select({ count: sql<number>`count(*)` })
			.from(feedItems)
			.where(eq(feedItems.status, "pending"))
			.get()?.count ?? 0;
	const pendingNews =
		db
			.select({ count: sql<number>`count(*)` })
			.from(entityNews)
			.where(eq(entityNews.status, "draft"))
			.get()?.count ?? 0;
	const pendingEvents =
		db.select({ count: sql<number>`count(*)` }).from(events).where(eq(events.status, "draft")).get()
			?.count ?? 0;

	const total = pendingRegs + pendingClaims + pendingFeeds + pendingNews + pendingEvents;

	if (total === 0) {
		return "Geen openstaande items. Alles is bijgewerkt.";
	}

	const lines = [`<b>Openstaande items</b> (${total} totaal)`, ""];
	if (pendingRegs > 0) lines.push(`- <b>${pendingRegs}</b> registraties`);
	if (pendingClaims > 0) lines.push(`- <b>${pendingClaims}</b> claims`);
	if (pendingFeeds > 0) lines.push(`- <b>${pendingFeeds}</b> feed items`);
	if (pendingNews > 0) lines.push(`- <b>${pendingNews}</b> nieuwsberichten (concept)`);
	if (pendingEvents > 0) lines.push(`- <b>${pendingEvents}</b> evenementen (concept)`);

	return lines.join("\n");
}

// --- Social Media Reminder ---

/** Week 1 starts on this Monday. */
const SOCIAL_MEDIA_START_DATE = new Date("2026-04-14T00:00:00");

/** 12-week campaign cycle length. */
const CAMPAIGN_CYCLE_WEEKS = 12;

interface SocialMediaDay {
	dayOfWeek: number; // 1=Monday ... 5=Friday
	dayLabel: string;
	time: string;
	theme: string;
	emoji: string;
	suggestion: string;
}

const SOCIAL_MEDIA_SCHEDULE: SocialMediaDay[] = [
	{
		dayOfWeek: 1,
		dayLabel: "Maandag",
		time: "08:30",
		theme: "Kennisbank tip",
		emoji: "\u{1F4DA}",
		suggestion: "Deel een educatief artikel uit de kennisbank",
	},
	{
		dayOfWeek: 2,
		dayLabel: "Dinsdag",
		time: "09:00",
		theme: "Gemeente spotlight",
		emoji: "\u{1F3D8}\uFE0F",
		suggestion: "Maak een Reel met een gemeente-diorama",
	},
	{
		dayOfWeek: 3,
		dayLabel: "Woensdag",
		time: "08:30",
		theme: "Claim CTA / Community",
		emoji: "\u{1F91D}",
		suggestion: "Roep ondernemers op hun profiel te claimen",
	},
	{
		dayOfWeek: 4,
		dayLabel: "Donderdag",
		time: "09:00",
		theme: "Ondernemer spotlight / Nieuws",
		emoji: "\u{2B50}",
		suggestion: "Licht een ondernemer of nieuwsbericht uit",
	},
	{
		dayOfWeek: 5,
		dayLabel: "Vrijdag",
		time: "08:30",
		theme: "Variabel",
		emoji: "\u{1F389}",
		suggestion: "Evenement, achter de schermen, of weekafsluiter",
	},
];

/**
 * Calculate the week number within the campaign cycle (1-based)
 * and the post number within the current week (1-based).
 */
function getSocialMediaWeekInfo(date: Date): {
	weekNumber: number;
	cycleWeek: number;
	postNumber: number;
} {
	const startMs = SOCIAL_MEDIA_START_DATE.getTime();
	const nowMs = date.getTime();
	const diffMs = nowMs - startMs;
	if (diffMs < 0) return { weekNumber: 0, cycleWeek: 0, postNumber: 0 };

	const daysSinceStart = Math.floor(diffMs / (1000 * 60 * 60 * 24));
	const weekNumber = Math.floor(daysSinceStart / 7) + 1;
	const cycleWeek = ((weekNumber - 1) % CAMPAIGN_CYCLE_WEEKS) + 1;

	// Post number = day of week index within Mon-Fri (1-5)
	const dayOfWeek = date.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat
	const postNumber = dayOfWeek >= 1 && dayOfWeek <= 5 ? dayOfWeek : 0;

	return { weekNumber, cycleWeek, postNumber };
}

/**
 * Pick a gemeente for the Tuesday spotlight.
 * Uses the week number to cycle deterministically through all gemeenten.
 */
function getSpotlightGemeente(
	weekNumber: number,
): { name: string; slug: string; businessCount: number } | null {
	try {
		const allGemeenten = db
			.select({ slug: gemeentenTable.slug, name: gemeentenTable.name })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.status, "active"))
			.all();

		if (allGemeenten.length === 0) return null;

		const idx = (weekNumber - 1) % allGemeenten.length;
		const gemeente = allGemeenten[idx];

		// Count active businesses in this gemeente
		const countResult = sqlite
			.prepare(
				"SELECT count(*) as c FROM businesses WHERE status = 'active' AND city IN (SELECT value FROM json_each((SELECT json(dorpen) FROM gemeenten WHERE slug = ?)))",
			)
			.get(gemeente.slug) as { c: number } | undefined;
		const businessCount = countResult?.c ?? 0;

		return { name: gemeente.name, slug: gemeente.slug, businessCount };
	} catch {
		return null;
	}
}

/**
 * Get the latest published kennisbank article for Monday tips.
 */
function getLatestArticle(): { title: string; slug: string } | null {
	try {
		const article = db
			.select({ title: articles.title, slug: articles.slug })
			.from(articles)
			.orderBy(desc(articles.publishedAt))
			.limit(1)
			.get();
		return article ?? null;
	} catch {
		return null;
	}
}

/**
 * Build the suggested post text based on the day's theme.
 */
function buildSuggestedPost(day: SocialMediaDay, weekNumber: number): string {
	const Q = "\u201C"; // left double curly quote
	const QE = "\u201D"; // right double curly quote

	if (day.dayOfWeek === 1) {
		// Monday: Kennisbank tip
		const article = getLatestArticle();
		if (article) {
			return [
				`${Q}${article.title}`,
				"",
				"Lees het volledige artikel op onze kennisbank:",
				`ondernemenindekempen.nl/kennisbank/${article.slug}`,
				"",
				`#OndernemenInDeKempen #Kennisbank #Kempen${QE}`,
			].join("\n");
		}
		return [
			`${Q}Wist je dat onze kennisbank vol praktische tips zit voor ondernemers in de Kempen?`,
			"",
			"ondernemenindekempen.nl/kennisbank",
			"",
			`#OndernemenInDeKempen #Kennisbank #Kempen${QE}`,
		].join("\n");
	}

	if (day.dayOfWeek === 2) {
		// Tuesday: Gemeente spotlight
		const gemeente = getSpotlightGemeente(weekNumber);
		if (gemeente) {
			return [
				`${Q}Wist je dat er ${gemeente.businessCount} bedrijven in ${gemeente.name} staan?`,
				"",
				`Ontdek het ondernemerslandschap van ${gemeente.name}.`,
				`ondernemenindekempen.nl/regio/${gemeente.slug}`,
				"",
				`#OndernemenInDeKempen #${gemeente.name.replace(/\s+/g, "")}${QE}`,
			].join("\n");
		}
	}

	if (day.dayOfWeek === 3) {
		// Wednesday: Claim CTA
		return [
			`${Q}Staat jouw bedrijf al op Ondernemen in de Kempen?`,
			"",
			"Claim je profiel en beheer je eigen bedrijfspagina.",
			"Het is en blijft helemaal gratis!",
			"",
			"ondernemenindekempen.nl/profiel-claimen",
			"",
			`#OndernemenInDeKempen #Kempen #Gratis${QE}`,
		].join("\n");
	}

	if (day.dayOfWeek === 4) {
		// Thursday: Ondernemer spotlight
		return [
			`${Q}Ken jij een ondernemer in de Kempen die het verdient in de spotlight te staan?`,
			"",
			"Tag ze hieronder!",
			"",
			"ondernemenindekempen.nl/bedrijvengids",
			"",
			`#OndernemenInDeKempen #Ondernemer #Kempen${QE}`,
		].join("\n");
	}

	// Friday: Variabel
	return [
		`${Q}Een fijne vrijdag gewenst aan alle ondernemers in de Kempen!`,
		"",
		"Heb je komend weekend een evenement of activiteit? Laat het ons weten!",
		"",
		"ondernemenindekempen.nl/evenementen",
		"",
		`#OndernemenInDeKempen #Weekend #Kempen${QE}`,
	].join("\n");
}

/**
 * Send a social media posting reminder via Telegram.
 * Only fires on weekdays (Mon-Fri). Called from the daily cron.
 */
export async function notifySocialMediaReminder(): Promise<void> {
	const now = new Date();
	const dayOfWeek = now.getDay(); // 0=Sun, 1=Mon, ..., 6=Sat

	// Only fire on weekdays
	if (dayOfWeek < 1 || dayOfWeek > 5) return;

	const schedule = SOCIAL_MEDIA_SCHEDULE.find((s) => s.dayOfWeek === dayOfWeek);
	if (!schedule) return;

	const { weekNumber, cycleWeek, postNumber } = getSocialMediaWeekInfo(now);
	if (weekNumber === 0) return; // Before campaign start

	const suggestedPost = buildSuggestedPost(schedule, weekNumber);

	const lines = [
		"\u{1F4F1} <b>Social Media Herinnering</b>",
		"",
		`\u{1F4C5} ${schedule.dayLabel} ${schedule.time} \u2014 ${schedule.emoji} ${schedule.theme}`,
		`\u{1F3AF} ${schedule.suggestion}`,
		"",
		"\u{1F4A1} <b>Suggestie:</b>",
		escapeHtml(suggestedPost),
		"",
		`Week ${cycleWeek} van ${CAMPAIGN_CYCLE_WEEKS} | Post ${postNumber}/5 deze week`,
	];

	await sendTelegram(lines.join("\n"), {
		inline_keyboard: [
			[
				{ text: "\u2705 Gepubliceerd", callback_data: `social_done:${weekNumber}:${postNumber}` },
				{
					text: "\u23ED\uFE0F Overslaan",
					callback_data: `social_skip:${weekNumber}:${postNumber}`,
				},
			],
		],
	});
}

function escapeHtml(text: string): string {
	return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

export { sendTelegram, escapeHtml };
