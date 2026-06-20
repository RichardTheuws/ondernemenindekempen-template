import ThreadCard from "@/components/community/ThreadCard";
import Pagination from "@/components/pagination";
import { generateExcerpt } from "@/lib/community/markdown";
import type { ForumCategoryDetail, ForumThreadSummary } from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

type PageProps = {
	params: Promise<{ categorie: string }>;
	searchParams: Promise<{ pagina?: string; sort?: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { categorie } = await params;
	const row = sqlite
		.prepare("SELECT name, description FROM forum_categories WHERE slug = ?")
		.get(categorie) as { name: string; description: string | null } | undefined;
	if (!row) return { title: "Categorie niet gevonden" };
	return {
		title: `${row.name} — Community`,
		description: row.description ?? `Threads in de categorie ${row.name}.`,
	};
}

function loadCategory(slug: string): ForumCategoryDetail | null {
	const row = sqlite
		.prepare(
			`SELECT id, slug, name, description, parent_id, pillar, moderator_group_id,
			        sort_order, is_btw_helpdesk, is_anonymous_allowed, country_scope,
			        min_trust_level, thread_count, last_activity_at, created_at
			   FROM forum_categories WHERE slug = ?`,
		)
		.get(slug) as
		| {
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
		  }
		| undefined;
	if (!row) return null;
	return {
		id: row.id,
		slug: row.slug,
		name: row.name,
		description: row.description,
		parentId: row.parent_id,
		pillar: row.pillar as ForumCategoryDetail["pillar"],
		moderatorGroupId: row.moderator_group_id,
		sortOrder: row.sort_order,
		isBtwHelpdesk: row.is_btw_helpdesk === 1,
		isAnonymousAllowed: row.is_anonymous_allowed === 1,
		countryScope: row.country_scope,
		minTrustLevel: (row.min_trust_level >= 3
			? 3
			: row.min_trust_level <= 0
				? 0
				: row.min_trust_level) as 0 | 1 | 2 | 3,
		threadCount: row.thread_count,
		lastActivityAt: row.last_activity_at,
		createdAt: row.created_at,
		rulesMd: null,
		subscription: null,
	};
}

function loadThreads(
	categoryId: number,
	page: number,
): { threads: ForumThreadSummary[]; total: number } {
	const offset = (page - 1) * PAGE_SIZE;
	const countRow = sqlite
		.prepare(
			`SELECT COUNT(*) as n FROM forum_threads
			  WHERE category_id = ? AND status IN ('published','archived','locked')
			    AND deleted_at IS NULL`,
		)
		.get(categoryId) as { n: number };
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
			  WHERE t.category_id = ?
			    AND t.status IN ('published','archived','locked')
			    AND t.deleted_at IS NULL
			  ORDER BY t.is_pinned DESC, t.last_activity_at DESC
			  LIMIT ? OFFSET ?`,
		)
		.all(categoryId, PAGE_SIZE, offset) as Array<{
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
	const threads = rows.map((t) => ({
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
	return { threads, total: countRow.n };
}

export default async function CategoryPage({ params, searchParams }: PageProps) {
	const { categorie } = await params;
	const search = await searchParams;
	const page = Math.max(1, Number(search.pagina ?? 1));

	const category = loadCategory(categorie);
	if (!category) notFound();

	const { threads, total } = loadThreads(category.id, page);
	const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

	const session = await validateProfileSession();

	return (
		<section>
			<nav aria-label="Paden" className="mb-3 text-xs text-gray-500">
				<Link href="/community" className="hover:text-gray-700">
					Community
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">{category.name}</span>
			</nav>
			<header className="mb-6 flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0 flex-1">
					<h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{category.name}</h1>
					{category.description ? (
						<p className="mt-2 text-sm text-gray-600 sm:text-base">{category.description}</p>
					) : null}
				</div>
				{session ? (
					<Link
						href={`/community/${category.slug}/nieuw`}
						className="inline-flex items-center gap-1 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
					>
						<span aria-hidden="true">+</span> Nieuwe thread
					</Link>
				) : (
					<Link
						href="/profiel/login"
						className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Log in om te reageren
					</Link>
				)}
			</header>

			{threads.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-6 text-center">
					<h2 className="text-base font-semibold text-gray-900">
						Nog geen threads in {category.name}
					</h2>
					<p className="mt-1 text-sm text-gray-700">
						Wees de eerste. Wat speelt er in jouw werkveld?
					</p>
					{session ? (
						<Link
							href={`/community/${category.slug}/nieuw`}
							className="mt-3 inline-block rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
						>
							Start deze categorie met een thread
						</Link>
					) : null}
				</div>
			) : (
				<div className="space-y-3 sm:space-y-4">
					{threads.map((t) => (
						<ThreadCard key={t.id} thread={t} />
					))}
				</div>
			)}

			{totalPages > 1 ? (
				<Pagination
					currentPage={page}
					totalPages={totalPages}
					basePath={`/community/${category.slug}`}
				/>
			) : null}
		</section>
	);
}
