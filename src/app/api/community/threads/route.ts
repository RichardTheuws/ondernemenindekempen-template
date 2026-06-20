import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import { renderBodyMarkdown, slugifyTitle } from "@/lib/community/markdown";
import { notifyMention, notifyNewThread } from "@/lib/community/notifications";
import type { CreateThreadRequest, CreateThreadResponse } from "@/lib/community/types";
import { canPostInCategory } from "@/lib/community/types";
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.ondernemenindekempen.nl";

const RATE_LIMITS_PER_DAY: Record<0 | 1 | 2 | 3, number> = {
	0: 3,
	1: 10,
	2: 20,
	3: 20,
};

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<CreateThreadRequest>(request);

		// Honeypot — never log source IP on hit (weakens the trap).
		if (body.websiteUrl && body.websiteUrl.length > 0) {
			throw new CommunityError("E_HONEYPOT_TRIGGERED");
		}

		// Validation.
		const title = (body.title ?? "").trim();
		validateField(title.length >= 6, "title", "Minimaal 6 tekens");
		validateField(title.length <= 160, "title", "Maximaal 160 tekens");
		const rawBody = (body.body ?? "").trim();
		if (rawBody.length < 20) throw new CommunityError("E_BODY_TOO_SHORT");
		if (rawBody.length > 20000) throw new CommunityError("E_BODY_TOO_LONG");
		validateField(
			typeof body.categoryId === "number" && body.categoryId > 0,
			"categoryId",
			"Ongeldige categorie",
		);

		// Category + trust-level gate.
		const category = sqlite
			.prepare(
				"SELECT id, slug, country_scope, min_trust_level, is_anonymous_allowed FROM forum_categories WHERE id = ?",
			)
			.get(body.categoryId) as
			| {
					id: number;
					slug: string;
					country_scope: "all" | "nl" | "be";
					min_trust_level: number;
					is_anonymous_allowed: number;
			  }
			| undefined;
		if (!category) throw new CommunityError("E_CATEGORY_NOT_FOUND");

		if (
			!canPostInCategory(
				{
					countryScope: category.country_scope,
					minTrustLevel: clampTrust(category.min_trust_level),
				},
				{ country: user.country, trustLevel: user.trustLevel },
			)
		) {
			// country + trust combined — reuse the more specific 403 codes.
			if (user.trustLevel < category.min_trust_level) {
				throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
			}
			throw new CommunityError("E_POLICY_COUNTRY");
		}

		const wantsAnonymous = body.isAnonymous === true;
		if (wantsAnonymous && category.is_anonymous_allowed !== 1) {
			throw new CommunityError("E_POLICY_ANONYMOUS_DENIED");
		}

		// Rate-limit per user/day. SQL-backed would be more accurate; in-process
		// rateLimit gives us a floor guarantee (user:<id>).
		const dailyLimit = RATE_LIMITS_PER_DAY[user.trustLevel];
		applyRateLimit({
			key: `thread_post:${user.id}`,
			limit: dailyLimit,
			windowMs: 24 * 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		// Duplicate-title within 24h — §4.5.
		const now = Math.floor(Date.now() / 1000);
		const dupe = sqlite
			.prepare(
				"SELECT id FROM forum_threads WHERE author_id = ? AND title = ? AND created_at > ? AND deleted_at IS NULL",
			)
			.get(user.id, title, now - 86400) as { id: number } | undefined;
		if (dupe) throw new CommunityError("E_FORUM_DUPLICATE_THREAD");

		// Render body to HTML + extract mentions.
		const rendered = renderBodyMarkdown(rawBody);

		// Slug — unique per category — we append -<id>-like suffix on collision.
		const baseSlug = slugifyTitle(title);
		const slug = ensureUniqueSlug(category.id, baseSlug);

		// Write the thread + mentions + subscription atomically.
		const tx = sqlite.transaction((): number => {
			const res = sqlite
				.prepare(
					`INSERT INTO forum_threads (
						category_id, author_id, slug, title, body, body_html, status,
						is_anonymous, is_pinned, is_locked, country, view_count,
						comment_count, reaction_count, report_count, last_activity_at,
						created_at, updated_at
					) VALUES (?, ?, ?, ?, ?, ?, 'published', ?, 0, 0, ?, 0, 0, 0, 0, ?, ?, ?)`,
				)
				.run(
					category.id,
					user.id,
					slug,
					title,
					rawBody,
					rendered.html,
					wantsAnonymous && category.is_anonymous_allowed === 1 ? 1 : 0,
					user.country,
					now,
					now,
					now,
				);
			const threadId = Number(res.lastInsertRowid);

			// Resolve mentions against profile_users.name (v1 lookup — no `username`
			// column in schema yet; we match on lower(name). Orchestrator note:
			// this is less precise than a dedicated username column, see RFC 4.11).
			if (rendered.mentions.length > 0) {
				const placeholders = rendered.mentions.map(() => "?").join(",");
				const users = sqlite
					.prepare(
						`SELECT id FROM profile_users
						  WHERE status='active' AND lower(name) IN (${placeholders})`,
					)
					.all(...rendered.mentions) as Array<{ id: number }>;
				const insertMention = sqlite.prepare(
					"INSERT OR IGNORE INTO forum_mentions (source_type, source_id, mentioned_user_id, created_at) VALUES ('thread', ?, ?, ?)",
				);
				for (const u of users) {
					insertMention.run(threadId, u.id, now);
				}
			}

			// Auto-subscribe the author (level=all, digest=weekly).
			sqlite
				.prepare(
					`INSERT OR IGNORE INTO forum_subscriptions
					 (user_id, target_type, target_id, notification_level, digest_frequency, created_at)
					 VALUES (?, 'thread', ?, 'all', 'weekly', ?)`,
				)
				.run(user.id, threadId, now);

			// Bump category-denorm counters.
			sqlite
				.prepare(
					"UPDATE forum_categories SET thread_count = thread_count + 1, last_activity_at = ? WHERE id = ?",
				)
				.run(now, category.id);

			return threadId;
		});
		const threadId = tx();

		// Post-commit notifications — errors here must not roll back.
		notifyNewThread(threadId).catch(() => {});
		for (const mentionedName of rendered.mentions) {
			// Mention flow uses the comment-id shape in API; for threads we pass
			// commentId=0 (meaning: it's the thread body). The lookup to the
			// mentioned user happens inside notifyMention.
			const mRow = sqlite
				.prepare("SELECT id FROM profile_users WHERE status='active' AND lower(name) = ?")
				.get(mentionedName) as { id: number } | undefined;
			if (mRow) notifyMention(threadId, mRow.id).catch(() => {});
		}

		const response: CreateThreadResponse = {
			ok: true,
			threadId,
			slug,
			status: "published",
			url: `${BASE_URL}/community/${category.slug}/${slug}`,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}

function ensureUniqueSlug(categoryId: number, baseSlug: string): string {
	const existing = sqlite
		.prepare("SELECT 1 FROM forum_threads WHERE category_id = ? AND slug = ?")
		.get(categoryId, baseSlug) as { 1: number } | undefined;
	if (!existing) return baseSlug;
	let suffix = 2;
	// eslint-disable-next-line no-constant-condition
	while (true) {
		const candidate = `${baseSlug}-${suffix}`;
		const hit = sqlite
			.prepare("SELECT 1 FROM forum_threads WHERE category_id = ? AND slug = ?")
			.get(categoryId, candidate) as { 1: number } | undefined;
		if (!hit) return candidate;
		suffix += 1;
		if (suffix > 100) return `${baseSlug}-${Math.floor(Date.now() / 1000)}`;
	}
}

function clampTrust(n: number): 0 | 1 | 2 | 3 {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	return n === 1 ? 1 : 2;
}

// Note on status: in Sprint 2 we publish directly (status='published') for
// trust >= 1 or moderator. For trust 0, PRD wants ALTCHA verification first;
// Sprint 2 omits the ALTCHA integration (deferred to Sprint 4 UI wiring) and
// relies solely on the daily rate-limit + honeypot. This is a conscious gap
// — documented in the orchestrator report so it gets tightened in Sprint 4.

// successResponse is imported; keep build clean if we don't use it elsewhere.
// (Re-exported via handler-utils.)
