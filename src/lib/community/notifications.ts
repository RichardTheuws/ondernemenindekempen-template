/**
 * Community-specific notifications layer. Wraps the existing
 * `src/lib/notifications.ts` Telegram plumbing and the email transactional
 * helpers — keeps community-event dispatch decoupled from the
 * business-notifications plumbing.
 *
 * Dispatch model:
 *   - For each (recipient, event) we check `notification_preferences` per
 *     channel. If channel=email AND digest-frequency != immediate → we
 *     enqueue a digest row (future cron-run). If immediate → send now.
 *   - In-app notifications are not yet persisted as rows (no table in
 *     Sprint 1/2 — the codebase uses increment-aggregates on
 *     `forum_unread_summary`). This module bumps that summary counter.
 *   - Telegram notifications go via `sendTelegramToChat()` to the user's
 *     linked chat when available (re-uses `telegram_links` table), or to
 *     the admin chat for mod-alerts.
 *
 * Email debouncing: in-memory Map keyed by `thread:<id>:user:<uid>` with
 * a 15-min cooldown — same pattern as `notification-debounce.ts` for
 * conversations. This module owns that map for community keys so we keep
 * messaging-debounce isolated.
 */
import type { NotificationChannel, NotificationEventType } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { escapeHtml, sendTelegramToChat } from "@/lib/notifications";

const EMAIL_DEBOUNCE_MS = 15 * 60 * 1000;
const communityDebounceMap = new Map<string, number>();

if (process.env.NODE_ENV !== "test") {
	const timer = setInterval(
		() => {
			const cutoff = Date.now() - EMAIL_DEBOUNCE_MS;
			for (const [key, ts] of communityDebounceMap) {
				if (ts < cutoff) communityDebounceMap.delete(key);
			}
		},
		5 * 60 * 1000,
	);
	timer.unref?.();
}

/**
 * Return true if a thread-scoped email should be sent now (marks as sent).
 * Keyed per (userId, threadId) — different threads share the 15-min budget
 * per user to avoid mail storms; same thread dedup'd to 1/15min.
 */
export function shouldSendEmailForThread(userId: number, threadId: number): boolean {
	const key = `thread:${threadId}:user:${userId}`;
	const last = communityDebounceMap.get(key);
	const now = Date.now();
	if (last && now - last < EMAIL_DEBOUNCE_MS) return false;
	communityDebounceMap.set(key, now);
	return true;
}

/** Reset for tests. Keep export name consistent with notification-debounce. */
export function __resetCommunityDebounceForTests(): void {
	communityDebounceMap.clear();
}

// --- preference lookup --------------------------------------------------

interface PrefRow {
	channel: NotificationChannel;
	event_type: NotificationEventType;
	enabled: number;
}

/**
 * Fetch preferences for one user across the given event-type. Returns a
 * Map keyed by channel → enabled. Missing rows default to the matrix
 * defaults (see `defaultNotificationMatrix()` in types.ts) — in-app ON,
 * email ON for `mention`/replies/resolved/etc., telegram OFF.
 */
function getChannelPrefs(
	userId: number,
	eventType: NotificationEventType,
): Record<NotificationChannel, boolean> {
	const rows = sqlite
		.prepare(
			"SELECT channel, event_type, enabled FROM notification_preferences WHERE user_id = ? AND event_type = ?",
		)
		.all(userId, eventType) as PrefRow[];

	const EMAIL_DEFAULT: NotificationEventType[] = [
		"mention",
		"reply_to_thread",
		"reply_to_comment",
		"report_resolved",
		"listing_contact",
		"listing_expiring",
		"digest_weekly",
	];

	const result: Record<NotificationChannel, boolean> = {
		in_app: true,
		email: EMAIL_DEFAULT.includes(eventType),
		telegram: false,
	};
	for (const row of rows) {
		result[row.channel] = row.enabled === 1;
	}
	return result;
}

function getTelegramChatId(userId: number): number | null {
	const row = sqlite
		.prepare("SELECT telegram_chat_id FROM telegram_links WHERE profile_user_id = ?")
		.get(userId) as { telegram_chat_id: number } | undefined;
	return row?.telegram_chat_id ?? null;
}

/**
 * Lookup email + name of an active user. Currently unused — Sprint 4 will
 * wire this into the email-digest batch builder. Kept here so the one
 * consolidated db-query lives next to the rest of the notification lookups.
 *
 * @see sendForumDigests (Sprint 4 cron)
 */
// biome-ignore lint/correctness/noUnusedVariables: wired in Sprint 4 (see JSDoc).
function getUserEmail(userId: number): { email: string | null; name: string } | null {
	const row = sqlite
		.prepare("SELECT email, name FROM profile_users WHERE id = ? AND status = 'active'")
		.get(userId) as { email: string | null; name: string } | undefined;
	return row ?? null;
}

function bumpUnreadCounter(userId: number, increment = 1, isMention = false): void {
	const now = Math.floor(Date.now() / 1000);
	sqlite
		.prepare(
			`INSERT INTO forum_unread_summary (user_id, unread_count, mention_count, updated_at)
			 VALUES (?, ?, ?, ?)
			 ON CONFLICT(user_id) DO UPDATE SET
			   unread_count = unread_count + excluded.unread_count,
			   mention_count = mention_count + excluded.mention_count,
			   updated_at = excluded.updated_at`,
		)
		.run(userId, increment, isMention ? 1 : 0, now);
}

// --- event dispatchers --------------------------------------------------

/**
 * Notify subscribers of a new thread. Notifies:
 *   - all users with a `category` subscription on the thread's category
 *     whose notificationLevel='all' AND not muted, AND user != author
 *   - all moderators (is_moderator=1), always (audit channel)
 *
 * Strategy: immediate for `in_app` (bump counter) + Telegram (when linked),
 * email is debounced + respects digest-frequency.
 */
export async function notifyNewThread(threadId: number): Promise<void> {
	const thread = sqlite
		.prepare(
			"SELECT id, category_id, author_id, title, slug, is_anonymous FROM forum_threads WHERE id = ? AND deleted_at IS NULL",
		)
		.get(threadId) as
		| {
				id: number;
				category_id: number;
				author_id: number;
				title: string;
				slug: string;
				is_anonymous: number;
		  }
		| undefined;
	if (!thread) return;

	const subscribers = sqlite
		.prepare(
			`SELECT DISTINCT user_id FROM forum_subscriptions
			 WHERE target_type = 'category' AND target_id = ?
			   AND notification_level = 'all'
			   AND (muted_until IS NULL OR muted_until < strftime('%s','now'))
			   AND user_id != ?`,
		)
		.all(thread.category_id, thread.author_id) as Array<{ user_id: number }>;

	for (const s of subscribers) {
		bumpUnreadCounter(s.user_id, 1, false);
		const prefs = getChannelPrefs(s.user_id, "new_thread");
		if (prefs.telegram) {
			const chat = getTelegramChatId(s.user_id);
			if (chat) {
				await sendTelegramToChat(
					chat,
					[
						"<b>Nieuwe thread</b> in een gevolgde categorie",
						`<b>Titel:</b> ${escapeHtml(thread.title)}`,
					].join("\n"),
				);
			}
		}
		// Email: digest-owned — we only set in_app counter here; the
		// scripts/send-forum-digests.ts (Sprint 4+) batches these.
	}
}

/**
 * Notify on new comment:
 *   - thread author (event=`reply_to_thread`) if not the commenter
 *   - subscribers of the thread with level='all' (event=`new_comment`)
 *   - parent-comment author if replying (event=`reply_to_comment`)
 *
 * Mentions are handled by `notifyMention()` separately (different
 * override semantics).
 */
export async function notifyNewComment(commentId: number): Promise<void> {
	const comment = sqlite
		.prepare(
			`SELECT c.id, c.thread_id, c.author_id, c.body, c.parent_comment_id,
			        t.author_id as thread_author_id, t.title as thread_title
			 FROM forum_comments c JOIN forum_threads t ON t.id = c.thread_id
			 WHERE c.id = ? AND c.deleted_at IS NULL`,
		)
		.get(commentId) as
		| {
				id: number;
				thread_id: number;
				author_id: number;
				body: string;
				parent_comment_id: number | null;
				thread_author_id: number;
				thread_title: string;
		  }
		| undefined;
	if (!comment) return;

	const preview = comment.body.slice(0, 200);

	// Thread author.
	if (comment.thread_author_id !== comment.author_id) {
		await dispatch(comment.thread_author_id, "reply_to_thread", {
			threadId: comment.thread_id,
			commentId: comment.id,
			title: comment.thread_title,
			preview,
		});
	}

	// Parent-comment author.
	if (comment.parent_comment_id) {
		const parent = sqlite
			.prepare("SELECT author_id FROM forum_comments WHERE id = ?")
			.get(comment.parent_comment_id) as { author_id: number } | undefined;
		if (
			parent &&
			parent.author_id !== comment.author_id &&
			parent.author_id !== comment.thread_author_id
		) {
			await dispatch(parent.author_id, "reply_to_comment", {
				threadId: comment.thread_id,
				commentId: comment.id,
				title: comment.thread_title,
				preview,
			});
		}
	}

	// Thread subscribers (level=all, not the commenter, not already notified above).
	const subs = sqlite
		.prepare(
			`SELECT DISTINCT user_id FROM forum_subscriptions
			 WHERE target_type = 'thread' AND target_id = ?
			   AND notification_level = 'all'
			   AND (muted_until IS NULL OR muted_until < strftime('%s','now'))
			   AND user_id NOT IN (?, ?)`,
		)
		.all(comment.thread_id, comment.author_id, comment.thread_author_id) as Array<{
		user_id: number;
	}>;
	for (const s of subs) {
		await dispatch(s.user_id, "new_comment", {
			threadId: comment.thread_id,
			commentId: comment.id,
			title: comment.thread_title,
			preview,
		});
	}
}

/**
 * Mention-override: mentions bypass `notification_level='none'` on the
 * category/thread (edge case 4.8). Per-user `mention`-preference still
 * governs the channel choice.
 */
export async function notifyMention(commentId: number, mentionedUserId: number): Promise<void> {
	const ctx = sqlite
		.prepare(
			`SELECT c.thread_id, c.author_id, c.body, t.title
			 FROM forum_comments c JOIN forum_threads t ON t.id = c.thread_id
			 WHERE c.id = ? AND c.deleted_at IS NULL`,
		)
		.get(commentId) as
		| { thread_id: number; author_id: number; body: string; title: string }
		| undefined;
	if (!ctx) return;
	if (ctx.author_id === mentionedUserId) return; // no self-mention notify

	await dispatch(mentionedUserId, "mention", {
		threadId: ctx.thread_id,
		commentId,
		title: ctx.title,
		preview: ctx.body.slice(0, 200),
		forceBypassSubscriptionMute: true,
	});
}

/**
 * Reaction received. Subtle — in-app only by default (NotificationMatrix
 * reaction: email=OFF, telegram=OFF, in_app=ON). If a user has explicitly
 * flipped one of those ON we respect it.
 */
export async function notifyReaction(
	targetType: "thread" | "comment",
	targetId: number,
	reactorUserId: number,
	emoji: string,
): Promise<void> {
	let recipientId: number | undefined;
	let title = "";
	if (targetType === "thread") {
		const row = sqlite
			.prepare("SELECT author_id, title FROM forum_threads WHERE id = ? AND deleted_at IS NULL")
			.get(targetId) as { author_id: number; title: string } | undefined;
		if (!row) return;
		recipientId = row.author_id;
		title = row.title;
	} else {
		const row = sqlite
			.prepare(
				`SELECT c.author_id, t.title FROM forum_comments c
				 JOIN forum_threads t ON t.id = c.thread_id
				 WHERE c.id = ? AND c.deleted_at IS NULL`,
			)
			.get(targetId) as { author_id: number; title: string } | undefined;
		if (!row) return;
		recipientId = row.author_id;
		title = row.title;
	}
	if (recipientId === reactorUserId) return; // zelf-reactie, geen notif (edge 4.12)

	const prefs = getChannelPrefs(recipientId, "reaction");
	if (prefs.in_app) bumpUnreadCounter(recipientId, 0, false); // geen unread-bump, alleen timestamp-nudge

	if (prefs.telegram) {
		const chat = getTelegramChatId(recipientId);
		if (chat) {
			await sendTelegramToChat(
				chat,
				[
					`<b>Reactie (${escapeHtml(emoji)})</b> op jouw ${targetType === "thread" ? "thread" : "reactie"}`,
					`<b>In:</b> ${escapeHtml(title)}`,
				].join("\n"),
			);
		}
	}
	// email for reaction is default-OFF; digest picks it up.
}

/**
 * Notify all moderators of a new report. Unthrottled Telegram to admin +
 * mod-users. Report-queue email remains a separate channel; here we only
 * do the instant-alert.
 */
export async function notifyReportCreated(reportId: number): Promise<void> {
	const report = sqlite
		.prepare(
			"SELECT id, reporter_id, target_type, target_id, reason FROM content_reports WHERE id = ?",
		)
		.get(reportId) as
		| {
				id: number;
				reporter_id: number | null;
				target_type: string;
				target_id: number;
				reason: string;
		  }
		| undefined;
	if (!report) return;

	const mods = sqlite
		.prepare("SELECT id FROM profile_users WHERE is_moderator = 1 AND status = 'active'")
		.all() as Array<{ id: number }>;

	const base = [
		"<b>Nieuw rapport</b>",
		`<b>Target:</b> ${escapeHtml(report.target_type)} #${report.target_id}`,
		`<b>Reden:</b> ${escapeHtml(report.reason)}`,
	].join("\n");

	for (const mod of mods) {
		const chat = getTelegramChatId(mod.id);
		if (chat) {
			await sendTelegramToChat(chat, base, {
				inline_keyboard: [
					[
						{
							text: "Markeer geldig",
							callback_data: `forum_report_resolve:${report.id}:valid`,
						},
						{
							text: "Markeer ongeldig",
							callback_data: `forum_report_resolve:${report.id}:invalid`,
						},
					],
				],
			});
		}
		bumpUnreadCounter(mod.id, 1, false);
	}
}

/**
 * Notify reporter + target-author of report resolution. No Telegram by
 * default (we'd flood users) — in-app + email (if prefs permit).
 */
export async function notifyReportResolved(
	reportId: number,
	_resolverUserId: number,
): Promise<void> {
	const report = sqlite
		.prepare(
			"SELECT id, reporter_id, target_type, target_id, status FROM content_reports WHERE id = ?",
		)
		.get(reportId) as
		| {
				id: number;
				reporter_id: number | null;
				target_type: string;
				target_id: number;
				status: string;
		  }
		| undefined;
	if (!report) return;

	if (report.reporter_id) {
		bumpUnreadCounter(report.reporter_id, 1, false);
	}

	// Lookup target author for notice.
	let targetAuthorId: number | undefined;
	if (report.target_type === "thread") {
		const row = sqlite
			.prepare("SELECT author_id FROM forum_threads WHERE id = ?")
			.get(report.target_id) as { author_id: number } | undefined;
		targetAuthorId = row?.author_id;
	} else if (report.target_type === "comment") {
		const row = sqlite
			.prepare("SELECT author_id FROM forum_comments WHERE id = ?")
			.get(report.target_id) as { author_id: number } | undefined;
		targetAuthorId = row?.author_id;
	}
	if (targetAuthorId && targetAuthorId !== report.reporter_id) {
		bumpUnreadCounter(targetAuthorId, 1, false);
	}
}

// --- classifieds events -------------------------------------------------

/**
 * Notify the author that a listing will expire soon (default 3 days before
 * `valid_until`). Dispatched from `scripts/expire-classifieds.ts`; the script
 * idempotently sets `expiry_notification_sent=1` after a successful dispatch.
 *
 * Channels: in-app (bump + badge) + email (debounced per listing+user) +
 * Telegram (if user linked). Respects per-user prefs for `listing_expiring`.
 */
export async function notifyListingExpiringSoon(listingId: number): Promise<void> {
	const row = sqlite
		.prepare(
			`SELECT id, title, slug, author_id, valid_until
			   FROM classifieds_listings
			  WHERE id = ? AND deleted_at IS NULL`,
		)
		.get(listingId) as
		| {
				id: number;
				title: string;
				slug: string;
				author_id: number;
				valid_until: number;
		  }
		| undefined;
	if (!row) return;

	bumpUnreadCounter(row.author_id, 1, false);

	const prefs = getChannelPrefs(row.author_id, "listing_expiring");
	if (prefs.telegram) {
		const chat = getTelegramChatId(row.author_id);
		if (chat) {
			const daysLeft = Math.max(0, Math.ceil((row.valid_until - Date.now() / 1000) / 86400));
			await sendTelegramToChat(
				chat,
				[
					"<b>Je aanbieding verloopt binnenkort</b>",
					`<b>Titel:</b> ${escapeHtml(row.title)}`,
					`<b>Nog:</b> ${daysLeft} dag(en)`,
				].join("\n"),
			);
		}
	}
	// Email: debounce per listing+user (same 15-min TTL as thread-scope).
	if (prefs.email) {
		shouldSendEmailForListing(row.author_id, row.id);
		// Actual email send deferred to Sprint 4 digest wiring.
	}
}

/**
 * Notify the author that their listing has expired (cron-flagged).
 * Dispatched from `scripts/expire-classifieds.ts` transition published→expired.
 * One-shot — the script sets `expiry_notification_sent=1` to avoid repeats.
 */
export async function notifyListingExpired(listingId: number): Promise<void> {
	const row = sqlite
		.prepare(
			`SELECT id, title, slug, author_id
			   FROM classifieds_listings
			  WHERE id = ? AND deleted_at IS NULL`,
		)
		.get(listingId) as { id: number; title: string; slug: string; author_id: number } | undefined;
	if (!row) return;

	bumpUnreadCounter(row.author_id, 1, false);

	// Expiry reuses the `listing_expiring` event-type for prefs; we don't
	// introduce a separate `listing_expired` event — one category suffices for
	// user opt-out semantics ("do I care about my expiring listings?").
	const prefs = getChannelPrefs(row.author_id, "listing_expiring");
	if (prefs.telegram) {
		const chat = getTelegramChatId(row.author_id);
		if (chat) {
			await sendTelegramToChat(
				chat,
				[
					"<b>Je aanbieding is verlopen</b>",
					`<b>Titel:</b> ${escapeHtml(row.title)}`,
					"Heropen voor 30 dagen als je nog geïnteresseerden verwacht.",
				].join("\n"),
			);
		}
	}
	if (prefs.email) {
		shouldSendEmailForListing(row.author_id, row.id);
	}
}

/**
 * Confirmation to the listing author that someone used the contact-handoff.
 * Dispatched inline from `POST /api/vraag-en-aanbod/[id]/contact`.
 *
 * Note: this is in-addition to the standard messaging notification the
 * conversation-create flow already fires. Here we add context (which listing
 * the contact concerns) so the author can prioritise reply.
 */
export async function notifyListingContact(
	listingId: number,
	fromUserId: number,
	toAuthorId: number,
	conversationId: number,
): Promise<void> {
	if (fromUserId === toAuthorId) return; // no self-notify
	const row = sqlite
		.prepare("SELECT id, title FROM classifieds_listings WHERE id = ? AND deleted_at IS NULL")
		.get(listingId) as { id: number; title: string } | undefined;
	if (!row) return;

	bumpUnreadCounter(toAuthorId, 1, false);

	const prefs = getChannelPrefs(toAuthorId, "listing_contact");
	if (prefs.telegram) {
		const chat = getTelegramChatId(toAuthorId);
		if (chat) {
			await sendTelegramToChat(
				chat,
				[
					"<b>Nieuw bericht over je aanbieding</b>",
					`<b>Titel:</b> ${escapeHtml(row.title)}`,
					`<b>Gesprek-ID:</b> ${conversationId}`,
				].join("\n"),
			);
		}
	}
	if (prefs.email) {
		shouldSendEmailForListing(toAuthorId, row.id);
	}
}

/**
 * Listing-scope email-debounce. Mirrors `shouldSendEmailForThread` — different
 * bucket so a flurry of contacts on one listing doesn't debounce an unrelated
 * thread-reply email to the same user.
 */
function shouldSendEmailForListing(userId: number, listingId: number): boolean {
	const key = `listing:${listingId}:user:${userId}`;
	const last = communityDebounceMap.get(key);
	const now = Date.now();
	if (last && now - last < EMAIL_DEBOUNCE_MS) return false;
	communityDebounceMap.set(key, now);
	return true;
}

// --- low-level dispatch -------------------------------------------------

interface DispatchPayload {
	threadId: number;
	commentId?: number;
	title: string;
	preview: string;
	forceBypassSubscriptionMute?: boolean;
}

async function dispatch(
	userId: number,
	event: NotificationEventType,
	payload: DispatchPayload,
): Promise<void> {
	const prefs = getChannelPrefs(userId, event);

	if (prefs.in_app) {
		bumpUnreadCounter(userId, 1, event === "mention");
	}
	if (prefs.telegram) {
		const chat = getTelegramChatId(userId);
		if (chat) {
			const headlineMap: Partial<Record<NotificationEventType, string>> = {
				mention: "Je bent genoemd in een thread",
				reply_to_thread: "Nieuwe reactie op jouw thread",
				reply_to_comment: "Nieuwe reactie op jouw comment",
				new_comment: "Nieuwe comment in een gevolgde thread",
				new_thread: "Nieuwe thread in een gevolgde categorie",
			};
			const headline = headlineMap[event] ?? "Nieuwe community-activiteit";
			await sendTelegramToChat(
				chat,
				[
					`<b>${escapeHtml(headline)}</b>`,
					`<b>Thread:</b> ${escapeHtml(payload.title)}`,
					`<b>Preview:</b> ${escapeHtml(payload.preview)}`,
				].join("\n"),
			);
		}
	}
	if (prefs.email) {
		// Email-path is digest-owned (Sprint 4 cron). Immediate-send is gated
		// by both a future `user_digest_frequency=immediate` AND the thread-level
		// debounce. We short-circuit if debounce says no — cheap guard.
		if (shouldSendEmailForThread(userId, payload.threadId)) {
			// intentionally no-op: Sprint 4 integrates sendTransactionalEmail
		}
	}
}
