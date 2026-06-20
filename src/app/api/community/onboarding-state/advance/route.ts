import { requireProfileSession } from "@/lib/community/auth";
import { assertCommunityEnabled } from "@/lib/community/feature-flag";
import {
	applyRateLimit,
	assertValidOrigin,
	parseJson,
	successResponse,
	toErrorResponse,
	validateField,
} from "@/lib/community/handler-utils";
import type {
	AdvanceOnboardingRequest,
	AdvanceOnboardingResponse,
	OnboardingStep,
	UserOnboardingState,
} from "@/lib/community/types";
import { ONBOARDING_STEPS, nextOnboardingStep } from "@/lib/community/types";
/**
 * POST /api/community/onboarding-state/advance — markeer onboarding-stap als voltooid.
 *
 * Twee flows:
 *   - `skip: true` → lifecycle='skipped', skipped_at=now. UI toont dismissible
 *     banner; gebruiker kan later opnieuw de wizard openen.
 *   - `step: <current>` → voeg stap toe aan stepsCompleted, advance naar
 *     `nextOnboardingStep()`. Als de volgende stap `null` is (step=klaar of
 *     onbekend), zet lifecycle='completed' en completed_at=now.
 *
 * Step-specifieke side-effects (stap `subscribe`):
 *   - Als `payload.categoryIds` een array is, maken we forum_subscriptions
 *     aan voor elke category met `notification_level='mentions'` +
 *     `digest_frequency='weekly'`. Idempotent via INSERT OR IGNORE.
 *
 * Auth: session required, feature-flag + origin-check.
 */
import { sqlite } from "@/lib/db";

export const dynamic = "force-dynamic";

type StateRow = {
	user_id: number;
	step: OnboardingStep;
	lifecycle: UserOnboardingState["lifecycle"];
	steps_completed: string;
	started_at: number;
	completed_at: number | null;
	skipped_at: number | null;
	last_seen_at: number;
};

function parseStepsCompleted(raw: string): OnboardingStep[] {
	try {
		const arr = JSON.parse(raw);
		if (!Array.isArray(arr)) return [];
		return arr.filter(
			(v): v is OnboardingStep =>
				typeof v === "string" && ONBOARDING_STEPS.includes(v as OnboardingStep),
		);
	} catch {
		return [];
	}
}

function toState(row: StateRow): UserOnboardingState {
	return {
		userId: row.user_id,
		step: row.step,
		lifecycle: row.lifecycle,
		stepsCompleted: parseStepsCompleted(row.steps_completed),
		startedAt: row.started_at,
		completedAt: row.completed_at,
		skippedAt: row.skipped_at,
		lastSeenAt: row.last_seen_at,
	};
}

function readOrCreateRow(userId: number, now: number): StateRow {
	const existing = sqlite
		.prepare(
			`SELECT user_id, step, lifecycle, steps_completed, started_at,
			        completed_at, skipped_at, last_seen_at
			   FROM user_onboarding_state WHERE user_id = ?`,
		)
		.get(userId) as StateRow | undefined;
	if (existing) return existing;
	sqlite
		.prepare(
			`INSERT INTO user_onboarding_state
			 (user_id, step, lifecycle, steps_completed, started_at, last_seen_at)
			 VALUES (?, 'ken_ons', 'active', '[]', ?, ?)`,
		)
		.run(userId, now, now);
	return {
		user_id: userId,
		step: "ken_ons",
		lifecycle: "active",
		steps_completed: "[]",
		started_at: now,
		completed_at: null,
		skipped_at: null,
		last_seen_at: now,
	};
}

export async function POST(request: Request) {
	try {
		assertValidOrigin(request);
		await assertCommunityEnabled();
		const user = await requireProfileSession();
		// Light rate-limit: onboarding has ~6 steps, so 20/hour is way more
		// than any legitimate user needs — catches runaway client loops.
		applyRateLimit({
			key: `onboarding_advance:${user.id}`,
			limit: 20,
			windowMs: 60 * 60 * 1000,
			code: "E_FORUM_RATE_LIMIT",
		});
		const body = await parseJson<AdvanceOnboardingRequest>(request);

		if (!body.skip) {
			validateField(
				typeof body.step === "string" && ONBOARDING_STEPS.includes(body.step as OnboardingStep),
				"step",
				"Ongeldige stap",
			);
		}

		const now = Math.floor(Date.now() / 1000);
		const current = readOrCreateRow(user.id, now);
		const completed = new Set<OnboardingStep>(parseStepsCompleted(current.steps_completed));

		// Skip-path.
		if (body.skip) {
			sqlite
				.prepare(
					`UPDATE user_onboarding_state
					    SET lifecycle = 'skipped',
					        skipped_at = ?,
					        last_seen_at = ?
					  WHERE user_id = ?`,
				)
				.run(now, now, user.id);
			const row = sqlite
				.prepare(
					`SELECT user_id, step, lifecycle, steps_completed, started_at,
					        completed_at, skipped_at, last_seen_at
					   FROM user_onboarding_state WHERE user_id = ?`,
				)
				.get(user.id) as StateRow;
			const response: AdvanceOnboardingResponse = {
				ok: true,
				state: toState(row),
				nextStep: null,
			};
			return successResponse(response);
		}

		const step = body.step as OnboardingStep;
		completed.add(step);
		const next = nextOnboardingStep(step);

		// Step-specifieke side-effects.
		if (step === "subscribe" && body.payload) {
			const rawIds = (body.payload as { categoryIds?: unknown }).categoryIds;
			if (Array.isArray(rawIds)) {
				const ids = rawIds.filter(
					(v): v is number => typeof v === "number" && Number.isFinite(v) && v > 0,
				);
				if (ids.length > 0) {
					const placeholders = ids.map(() => "?").join(",");
					const existing = sqlite
						.prepare(`SELECT id FROM forum_categories WHERE id IN (${placeholders})`)
						.all(...ids) as Array<{ id: number }>;
					const ins = sqlite.prepare(
						`INSERT OR IGNORE INTO forum_subscriptions
						 (user_id, target_type, target_id, notification_level, digest_frequency, created_at)
						 VALUES (?, 'category', ?, 'mentions', 'weekly', ?)`,
					);
					for (const cat of existing) {
						ins.run(user.id, cat.id, now);
					}
				}
			}
		}

		const isCompleted = next === null || step === "klaar";
		sqlite
			.prepare(
				`UPDATE user_onboarding_state
				    SET step = ?,
				        lifecycle = ?,
				        steps_completed = ?,
				        completed_at = ?,
				        last_seen_at = ?
				  WHERE user_id = ?`,
			)
			.run(
				isCompleted ? "klaar" : next,
				isCompleted ? "completed" : "active",
				JSON.stringify([...completed]),
				isCompleted ? now : current.completed_at,
				now,
				user.id,
			);

		const row = sqlite
			.prepare(
				`SELECT user_id, step, lifecycle, steps_completed, started_at,
				        completed_at, skipped_at, last_seen_at
				   FROM user_onboarding_state WHERE user_id = ?`,
			)
			.get(user.id) as StateRow;

		const response: AdvanceOnboardingResponse = {
			ok: true,
			state: toState(row),
			nextStep: isCompleted ? null : next,
		};
		return successResponse(response);
	} catch (err) {
		return toErrorResponse(err);
	}
}
