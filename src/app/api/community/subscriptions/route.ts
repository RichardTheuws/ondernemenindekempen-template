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
import { generateExcerpt } from "@/lib/community/markdown";
import type {
	DigestFrequency,
	ForumCategory,
	ForumSubscription,
	ForumSubscriptionSummary,
	ForumThreadSummary,
	MySubscriptionsResponse,
	NotificationLevel,
	Pillar,
	UpdateSubscriptionRequest,
	UpdateSubscriptionResponse,
} from "@/lib/community/types";
import { DIGEST_FREQUENCIES, NOTIFICATION_LEVELS } from "@/lib/community/types";
/**
 * GET  /api/community/subscriptions — list alle subscriptions van current user.
 * POST /api/community/subscriptions — upsert/toggle subscription op category OF thread.
 *
 * Target-model: precies één van `targetType: category|thread` + `targetId`.
 * UNIQUE(user_id, target_type, target_id) in DB dwingt dit af; handler
 * gebruikt INSERT ... ON CONFLICT DO UPDATE voor upsert-semantics.
 *
 * Speciale waarde: `notificationLevel='none'` blijft een rij — dat is
 * onderscheid met "nooit geabonneerd" (= geen rij). UI kan dus laten zien
 * dat iemand actief gedempt heeft.
 *
 * Auth: session required (zowel GET als POST — subscriptions zijn persoonlijk).
 * Feature-flag gating + origin-check op POST.
 */
import { sqlite } from "@/lib/db";
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const RATE_LIMIT_PER_HOUR = 60;

type SubRow = {
	id: number;
	user_id: number;
	target_type: "category" | "thread";
	target_id: number;
	notification_level: NotificationLevel;
	digest_frequency: DigestFrequency;
	muted_until: number | null;
	created_at: number;
};

function toSubscription(row: SubRow): ForumSubscription {
	return {
		id: row.id,
		userId: row.user_id,
		targetType: row.target_type,
		targetId: row.target_id,
		notificationLevel: row.notification_level,
		digestFrequency: row.digest_frequency,
		mutedUntil: row.muted_until,
		createdAt: row.created_at,
	};
}

function toSummary(row: SubRow): ForumSubscriptionSummary {
	return {
		targetType: row.target_type,
		targetId: row.target_id,
		notificationLevel: row.notification_level,
		digestFrequency: row.digest_frequency,
		mutedUntil: row.muted_until,
	};
}

// --- GET ---------------------------------------------------------------

export async function GET() {
	try {
		// Feature-flag uit is acceptabel voor GET — gebruikers zien hun eigen
		// (eventueel stale) subscriptions zodat een terug-aan-toggle de data
		// niet weggooit. Auth is nog steeds verplicht.
		const user = await requireProfileSession();

		const rows = sqlite
			.prepare(
				`SELECT id, user_id, target_type, target_id, notification_level,
				        digest_frequency, muted_until, created_at
				   FROM forum_subscriptions WHERE user_id = ?`,
			)
			.all(user.id) as SubRow[];

		const categoryRows = rows.filter((r) => r.target_type === "category");
		const threadRows = rows.filter((r) => r.target_type === "thread");

		// Hydrate categories.
		const categories: MySubscriptionsResponse["categories"] = [];
		if (categoryRows.length > 0) {
			const ids = categoryRows.map((r) => r.target_id);
			const placeholders = ids.map(() => "?").join(",");
			const catRows = sqlite
				.prepare(
					`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
					        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
					        min_trust_level, thread_count, last_activity_at, created_at
					   FROM forum_categories WHERE id IN (${placeholders})`,
				)
				.all(...ids) as Array<{
				id: number;
				slug: string;
				name: string;
				description: string | null;
				parent_id: number | null;
				pillar: string;
				moderator_group_id: number | null;
				sort_order: number;
				is_btw_helpdesk: number;
				is_anonymous_allowed: number;
				country_scope: "all" | "nl" | "be";
				min_trust_level: number;
				thread_count: number;
				last_activity_at: number | null;
				created_at: number;
			}>;
			const catById = new Map<number, ForumCategory>();
			for (const c of catRows) {
				catById.set(c.id, {
					id: c.id,
					slug: c.slug,
					name: c.name,
					description: c.description,
					parentId: c.parent_id,
					pillar: c.pillar as Pillar,
					moderatorGroupId: c.moderator_group_id,
					sortOrder: c.sort_order,
					isBtwHelpdesk: c.is_btw_helpdesk === 1,
					isAnonymousAllowed: c.is_anonymous_allowed === 1,
					countryScope: c.country_scope,
					minTrustLevel: clampTrust(c.min_trust_level),
					threadCount: c.thread_count,
					lastActivityAt: c.last_activity_at,
					createdAt: c.created_at,
				});
			}
			for (const sub of categoryRows) {
				const category = catById.get(sub.target_id);
				if (category) {
					categories.push({ category, subscription: toSummary(sub) });
				}
			}
		}

		// Hydrate threads.
		const threads: MySubscriptionsResponse["threads"] = [];
		if (threadRows.length > 0) {
			const ids = threadRows.map((r) => r.target_id);
			const placeholders = ids.map(() => "?").join(",");
			const trows = sqlite
				.prepare(
					`SELECT t.id, t.slug, t.category_id, t.title, t.body, t.status,
					        t.is_pinned, t.is_locked, t.is_anonymous, t.country,
					        t.view_count, t.comment_count, t.reaction_count,
					        t.last_activity_at, t.created_at, t.author_id,
					        u.name AS author_name,
					        c.slug AS category_slug, c.name AS category_name
					   FROM forum_threads t
					   JOIN profile_users u ON u.id = t.author_id
					   JOIN forum_categories c ON c.id = t.category_id
					  WHERE t.id IN (${placeholders}) AND t.deleted_at IS NULL`,
				)
				.all(...ids) as Array<{
				id: number;
				slug: string;
				category_id: number;
				title: string;
				body: string;
				status: ForumThreadSummary["status"];
				is_pinned: number;
				is_locked: number;
				is_anonymous: number;
				country: "nl" | "be" | null;
				view_count: number;
				comment_count: number;
				reaction_count: number;
				last_activity_at: number;
				created_at: number;
				author_id: number;
				author_name: string;
				category_slug: string;
				category_name: string;
			}>;
			const threadById = new Map<number, ForumThreadSummary>();
			for (const t of trows) {
				threadById.set(t.id, {
					id: t.id,
					slug: t.slug,
					categoryId: t.category_id,
					categorySlug: t.category_slug,
					categoryName: t.category_name,
					title: t.title,
					excerpt: generateExcerpt(t.body),
					status: t.status,
					isPinned: t.is_pinned === 1,
					isLocked: t.is_locked === 1,
					country: t.country,
					authorName: t.is_anonymous === 1 ? "Anoniem lid" : t.author_name,
					authorSlug: null,
					authorLogoUrl: null,
					viewCount: t.view_count,
					commentCount: t.comment_count,
					reactionCount: t.reaction_count,
					lastActivityAt: t.last_activity_at,
					createdAt: t.created_at,
				});
			}
			for (const sub of threadRows) {
				const thread = threadById.get(sub.target_id);
				if (thread) {
					threads.push({ thread, subscription: toSummary(sub) });
				}
			}
		}

		const body: MySubscriptionsResponse = { categories, threads };
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}

// --- POST --------------------------------------------------------------

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		const body = await parseJson<UpdateSubscriptionRequest>(request);

		validateField(
			body.targetType === "category" || body.targetType === "thread",
			"targetType",
			"Ongeldig target type",
		);
		validateField(
			typeof body.targetId === "number" && body.targetId > 0,
			"targetId",
			"Ongeldige target id",
		);
		if (!NOTIFICATION_LEVELS.includes(body.notificationLevel)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { notificationLevel: "Ongeldig niveau" },
			});
		}
		const digest = body.digestFrequency ?? "weekly";
		if (!DIGEST_FREQUENCIES.includes(digest)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { digestFrequency: "Ongeldige frequentie" },
			});
		}

		applyRateLimit({
			key: `subscription_toggle:${user.id}`,
			limit: RATE_LIMIT_PER_HOUR,
			windowMs: 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});

		// Verify target exists.
		if (body.targetType === "category") {
			const row = sqlite
				.prepare("SELECT id FROM forum_categories WHERE id = ?")
				.get(body.targetId) as { id: number } | undefined;
			if (!row) throw new CommunityError("E_CATEGORY_NOT_FOUND");
		} else {
			const row = sqlite
				.prepare("SELECT id, deleted_at FROM forum_threads WHERE id = ?")
				.get(body.targetId) as { id: number; deleted_at: number | null } | undefined;
			if (!row) throw new CommunityError("E_FORUM_THREAD_NOT_FOUND");
			if (row.deleted_at) throw new CommunityError("E_FORUM_THREAD_DELETED");
		}

		const now = Math.floor(Date.now() / 1000);
		const mutedUntil = body.mutedUntil === undefined ? null : body.mutedUntil;

		sqlite
			.prepare(
				`INSERT INTO forum_subscriptions
				 (user_id, target_type, target_id, notification_level, digest_frequency, muted_until, created_at)
				 VALUES (?, ?, ?, ?, ?, ?, ?)
				 ON CONFLICT(user_id, target_type, target_id) DO UPDATE SET
				   notification_level = excluded.notification_level,
				   digest_frequency   = excluded.digest_frequency,
				   muted_until        = excluded.muted_until`,
			)
			.run(
				user.id,
				body.targetType,
				body.targetId,
				body.notificationLevel,
				digest,
				mutedUntil,
				now,
			);

		const row = sqlite
			.prepare(
				`SELECT id, user_id, target_type, target_id, notification_level,
				        digest_frequency, muted_until, created_at
				   FROM forum_subscriptions
				  WHERE user_id = ? AND target_type = ? AND target_id = ?`,
			)
			.get(user.id, body.targetType, body.targetId) as SubRow | undefined;
		if (!row) {
			// Should be impossible — upsert just ran.
			throw new CommunityError("E_SERVER_ERROR", {
				detail: "Subscription insert did not roundtrip",
			});
		}

		const response: UpdateSubscriptionResponse = {
			ok: true,
			subscription: toSubscription(row),
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}

function clampTrust(n: number): 0 | 1 | 2 | 3 {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	return n === 1 ? 1 : 2;
}
