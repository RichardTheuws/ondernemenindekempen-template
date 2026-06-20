import { requireProfileSession } from "@/lib/community/auth";
import { toErrorResponse } from "@/lib/community/handler-utils";
import type {
	ForumCategory,
	OnboardingStateResponse,
	Pillar,
	UserOnboardingState,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
/**
 * GET /api/community/onboarding-state — huidige onboarding-state van current user.
 *
 * Eerste aanroep initialiseert een rij met defaults (`step='ken_ons'`,
 * `lifecycle='active'`, `started_at=now`) zodat de advance-flow altijd
 * een row heeft om te updaten.
 *
 * `profileCompleteness` en `recommendedCategories` zijn extra hulpdata voor
 * stap-2 (profiel aanvullen) en stap-3 (subscribe). V1 implementeren we ze
 * als hele simpele heuristieken; Sprint 4 UI kan rijker worden.
 *
 * Auth: session required.
 */
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type StateRow = {
	user_id: number;
	step: UserOnboardingState["step"];
	lifecycle: UserOnboardingState["lifecycle"];
	steps_completed: string;
	started_at: number;
	completed_at: number | null;
	skipped_at: number | null;
	last_seen_at: number;
};

function parseStepsCompleted(raw: string): UserOnboardingState["stepsCompleted"] {
	try {
		const arr = JSON.parse(raw);
		if (!Array.isArray(arr)) return [];
		return arr.filter(
			(v): v is UserOnboardingState["step"] =>
				typeof v === "string" &&
				["ken_ons", "profiel_aanvullen", "subscribe", "eerste_post", "klaar"].includes(v),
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

function readOrCreate(userId: number): UserOnboardingState {
	const now = Math.floor(Date.now() / 1000);
	const existing = sqlite
		.prepare(
			`SELECT user_id, step, lifecycle, steps_completed, started_at,
			        completed_at, skipped_at, last_seen_at
			   FROM user_onboarding_state WHERE user_id = ?`,
		)
		.get(userId) as StateRow | undefined;
	if (existing) {
		// Bump last_seen_at on every GET.
		sqlite
			.prepare("UPDATE user_onboarding_state SET last_seen_at = ? WHERE user_id = ?")
			.run(now, userId);
		return toState({ ...existing, last_seen_at: now });
	}
	sqlite
		.prepare(
			`INSERT INTO user_onboarding_state
			 (user_id, step, lifecycle, steps_completed, started_at, last_seen_at)
			 VALUES (?, 'ken_ons', 'active', '[]', ?, ?)`,
		)
		.run(userId, now, now);
	return {
		userId,
		step: "ken_ons",
		lifecycle: "active",
		stepsCompleted: [],
		startedAt: now,
		completedAt: null,
		skippedAt: null,
		lastSeenAt: now,
	};
}

/**
 * Profile-completeness helper — checks which of the important profile-fields
 * the user has filled. Heel eenvoudig gehouden voor Sprint 2: we kijken naar
 * 4 kernvelden op profile_users; de UI-copy hoort bij de fix-URLs.
 */
function profileCompleteness(userId: number): OnboardingStateResponse["profileCompleteness"] {
	const row = sqlite
		.prepare(
			`SELECT pu.name, pu.email, pu.phone,
			        b.short_description, b.logo_url
			   FROM profile_users pu
			   LEFT JOIN businesses b ON b.claimed_by = pu.id
			  WHERE pu.id = ?
			  LIMIT 1`,
		)
		.get(userId) as
		| {
				name: string | null;
				email: string | null;
				phone: string | null;
				short_description: string | null;
				logo_url: string | null;
		  }
		| undefined;
	if (!row) return undefined;

	const checks: Array<{ field: string; label: string; fixUrl: string; present: boolean }> = [
		{ field: "name", label: "Bedrijfsnaam", fixUrl: "/profiel", present: !!row.name },
		{ field: "email", label: "E-mailadres", fixUrl: "/profiel", present: !!row.email },
		{ field: "phone", label: "Telefoonnummer", fixUrl: "/profiel", present: !!row.phone },
		{
			field: "description",
			label: "Korte omschrijving",
			fixUrl: "/profiel/bewerken",
			present: !!(row.short_description && row.short_description.length > 10),
		},
		{
			field: "logo",
			label: "Bedrijfslogo",
			fixUrl: "/profiel/bewerken",
			present: !!row.logo_url,
		},
	];
	const filled = checks.filter((c) => c.present).length;
	const percentage = Math.round((filled / checks.length) * 100);
	const gaps = checks
		.filter((c) => !c.present)
		.map(({ field, label, fixUrl }) => ({ field, label, fixUrl }));
	return { percentage, gaps };
}

/**
 * Aanbevolen categorieën o.b.v. de 3 meest-actieve community-categories.
 * V1 keep it simple — Sprint 4 kan dit verrijken met branche-matching.
 */
function recommendedCategories(): ForumCategory[] {
	const rows = sqlite
		.prepare(
			`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
			        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
			        min_trust_level, thread_count, last_activity_at, created_at
			   FROM forum_categories
			  WHERE pillar = 'community'
			  ORDER BY sort_order ASC, name ASC
			  LIMIT 3`,
		)
		.all() as Array<{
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
	return rows.map((r) => ({
		id: r.id,
		slug: r.slug,
		name: r.name,
		description: r.description,
		parentId: r.parent_id,
		pillar: r.pillar as Pillar,
		moderatorGroupId: r.moderator_group_id,
		sortOrder: r.sort_order,
		isBtwHelpdesk: r.is_btw_helpdesk === 1,
		isAnonymousAllowed: r.is_anonymous_allowed === 1,
		countryScope: r.country_scope,
		minTrustLevel: clampTrust(r.min_trust_level),
		threadCount: r.thread_count,
		lastActivityAt: r.last_activity_at,
		createdAt: r.created_at,
	}));
}

function clampTrust(n: number): 0 | 1 | 2 | 3 {
	if (n <= 0) return 0;
	if (n >= 3) return 3;
	return n === 1 ? 1 : 2;
}

export async function GET() {
	try {
		const user = await requireProfileSession();
		const state = readOrCreate(user.id);
		const body: OnboardingStateResponse = {
			state,
			profileCompleteness: profileCompleteness(user.id),
			recommendedCategories: recommendedCategories(),
		};
		return NextResponse.json(body);
	} catch (err) {
		return toErrorResponse(err);
	}
}
