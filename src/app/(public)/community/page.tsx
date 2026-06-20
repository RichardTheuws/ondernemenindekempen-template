import ThreadCard from "@/components/community/ThreadCard";
import type {
	CategoriesListResponse,
	ForumCategory,
	ForumThreadSummary,
} from "@/lib/community/types";
import { PILLAR_LABELS } from "@/lib/community/types";
import { validateProfileSession } from "@/lib/profile-auth";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Community",
	description:
		"Een gesloten ruimte waar geclaimde Kempische ondernemers onderling sparren. Chronologisch, rustig, zonder reclame.",
};

async function loadCategories(): Promise<CategoriesListResponse | null> {
	try {
		const { sqlite } = await import("@/lib/db");
		const rows = sqlite
			.prepare(
				`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
				        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
				        min_trust_level, thread_count, last_activity_at, created_at
				   FROM forum_categories ORDER BY sort_order ASC, name ASC`,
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
		const categories: ForumCategory[] = rows.map((r) => ({
			id: r.id,
			slug: r.slug,
			name: r.name,
			description: r.description,
			parentId: r.parent_id,
			pillar: r.pillar as ForumCategory["pillar"],
			moderatorGroupId: r.moderator_group_id,
			sortOrder: r.sort_order,
			isBtwHelpdesk: r.is_btw_helpdesk === 1,
			isAnonymousAllowed: r.is_anonymous_allowed === 1,
			countryScope: r.country_scope,
			minTrustLevel: (r.min_trust_level >= 3
				? 3
				: r.min_trust_level <= 0
					? 0
					: r.min_trust_level) as 0 | 1 | 2 | 3,
			threadCount: r.thread_count,
			lastActivityAt: r.last_activity_at,
			createdAt: r.created_at,
		}));
		const PILLARS = ["community", "vakgebied", "crossborder", "regio", "help"] as const;
		return {
			pillars: PILLARS.map((p) => ({
				pillar: p,
				categories: categories.filter((c) => c.pillar === p),
			})),
		};
	} catch {
		return null;
	}
}

async function loadRecentThreads(limit: number): Promise<ForumThreadSummary[]> {
	try {
		const { sqlite } = await import("@/lib/db");
		const { generateExcerpt } = await import("@/lib/community/markdown");
		const rows = sqlite
			.prepare(
				`SELECT t.id, t.slug, t.category_id, t.title, t.body, t.status,
				        t.is_pinned, t.is_locked, t.country, t.view_count,
				        t.comment_count, t.reaction_count, t.last_activity_at, t.created_at,
				        t.author_id, t.is_anonymous, u.name AS author_name,
				        c.slug AS category_slug, c.name AS category_name
				   FROM forum_threads t
				   JOIN profile_users u ON u.id = t.author_id
				   JOIN forum_categories c ON c.id = t.category_id
				  WHERE t.status = 'published' AND t.deleted_at IS NULL
				  ORDER BY t.last_activity_at DESC
				  LIMIT ?`,
			)
			.all(limit) as Array<{
			id: number;
			slug: string;
			category_id: number;
			title: string;
			body: string;
			status: ForumThreadSummary["status"];
			is_pinned: number;
			is_locked: number;
			country: "nl" | "be" | null;
			view_count: number;
			comment_count: number;
			reaction_count: number;
			last_activity_at: number;
			created_at: number;
			author_id: number;
			is_anonymous: number;
			author_name: string;
			category_slug: string;
			category_name: string;
		}>;
		return rows.map((t) => ({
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
		}));
	} catch {
		return [];
	}
}

export default async function CommunityHomePage() {
	const session = await validateProfileSession();
	const [categoriesResult, recentThreads] = await Promise.all([
		loadCategories(),
		loadRecentThreads(8),
	]);

	return (
		<section aria-labelledby="community-title">
			<header className="mb-6">
				<h1 id="community-title" className="text-2xl font-bold text-gray-900 sm:text-3xl">
					Community
				</h1>
				<p className="mt-2 max-w-2xl text-sm text-gray-600 sm:text-base">
					Een gesloten ruimte waar geclaimde Kempische ondernemers onderling sparren. Je ziet hier
					wat er gebeurt in de categorieën die je volgt. Regels?{" "}
					<Link href="/hulp/community-richtlijnen" className="font-medium text-[#0C7ABF] underline">
						Lees de community-richtlijnen
					</Link>
					.
				</p>
				{session ? (
					<div className="mt-4 flex flex-wrap gap-3">
						<Link
							href="/community/zoek"
							className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
						>
							Zoek in de community
						</Link>
					</div>
				) : (
					<div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
						Log in met je geclaimde profiel om threads te starten en te reageren.{" "}
						<Link href="/profiel/login" className="font-medium underline">
							Inloggen
						</Link>
					</div>
				)}
			</header>

			{/* Onboarding-banner voor nieuwe gebruikers */}
			{session ? <OnboardingPromo /> : null}

			<div className="grid gap-6 lg:grid-cols-[1fr_minmax(240px,1fr)]">
				<section aria-label="Laatste activiteit">
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Laatste activiteit</h2>
					{recentThreads.length === 0 ? (
						<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-6 text-center">
							<p className="text-sm text-gray-700">Nog geen activiteit. Wees de eerste.</p>
							{session ? (
								<Link
									href="/community/algemeen/nieuw"
									className="mt-3 inline-block rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
								>
									Nieuwe thread
								</Link>
							) : null}
						</div>
					) : (
						<div className="space-y-3 sm:space-y-4">
							{recentThreads.map((t) => (
								<ThreadCard key={t.id} thread={t} />
							))}
						</div>
					)}
				</section>

				<section aria-label="Alle categorieën">
					<h2 className="mb-3 text-lg font-semibold text-gray-900">Jouw categorieën</h2>
					{categoriesResult?.pillars.some((p) => p.categories.length > 0) ? (
						<div className="space-y-4">
							{categoriesResult.pillars.map((p) =>
								p.categories.length === 0 ? null : (
									<div key={p.pillar}>
										<h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-gray-500">
											{PILLAR_LABELS[p.pillar]}
										</h3>
										<ul className="space-y-1">
											{p.categories.map((c) => (
												<li key={c.id}>
													<Link
														href={`/community/${c.slug}`}
														className="flex items-center justify-between rounded-md border border-gray-200 bg-white px-3 py-2 text-sm hover:border-gray-300"
													>
														<span className="truncate font-medium text-gray-900">{c.name}</span>
														<span className="ml-2 shrink-0 text-xs text-gray-500">
															{c.threadCount}
														</span>
													</Link>
												</li>
											))}
										</ul>
									</div>
								),
							)}
						</div>
					) : (
						<p className="text-sm text-gray-500">Nog geen categorieën beschikbaar.</p>
					)}
				</section>
			</div>
		</section>
	);
}

/**
 * Klein onboarding-blok voor ingelogde user die nog niet door onboarding is.
 * Server-Component, doet geen fetch-call (anders sluiten we tegen SSR-race).
 * Echte onboarding-state-fetch gebeurt op de `/community/onboarding` page.
 */
function OnboardingPromo() {
	return (
		<div className="mb-6 rounded-lg border border-[#FDF8F3] bg-[#FDF8F3] p-4">
			<h2 className="text-base font-semibold text-gray-900">Nieuw hier?</h2>
			<p className="mt-1 text-sm text-gray-700">
				In vijf korte stappen zet je jezelf klaar: kies categorieën, stel meldingen in, en plaats je
				eerste bericht.
			</p>
			<Link
				href="/community/onboarding"
				className="mt-3 inline-block rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
			>
				Start onboarding
			</Link>
		</div>
	);
}
