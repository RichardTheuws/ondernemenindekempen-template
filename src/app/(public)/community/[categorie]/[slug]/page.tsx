import CommentForm from "@/components/community/CommentForm";
import PostAuthor from "@/components/community/PostAuthor";
import ReactionBar from "@/components/community/ReactionBar";
import ThreadActions from "@/components/community/ThreadActions";
import ThreadSummary from "@/components/community/ThreadSummary";
import type {
	DigestFrequency,
	ForumComment,
	ForumThread,
	NotificationLevel,
	ReactionEmoji,
	ThreadStatus,
} from "@/lib/community/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

const PREVIEW_WORDS = 200;

type PageProps = {
	params: Promise<{ categorie: string; slug: string }>;
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { categorie, slug } = await params;
	const row = sqlite
		.prepare(
			`SELECT t.title, t.body FROM forum_threads t
			   JOIN forum_categories c ON c.id = t.category_id
			  WHERE c.slug = ? AND t.slug = ? AND t.deleted_at IS NULL`,
		)
		.get(categorie, slug) as { title: string; body: string } | undefined;
	if (!row) return { title: "Thread niet gevonden" };
	const excerpt = row.body.slice(0, 160).replace(/\s+/g, " ").trim();
	return {
		title: row.title,
		description: excerpt ? `${excerpt}…` : undefined,
	};
}

type ThreadRow = {
	id: number;
	slug: string;
	category_id: number;
	title: string;
	body: string;
	body_html: string;
	status: ThreadStatus;
	is_pinned: number;
	is_locked: number;
	is_anonymous: number;
	country: "nl" | "be" | null;
	view_count: number;
	comment_count: number;
	reaction_count: number;
	last_activity_at: number;
	created_at: number;
	updated_at: number;
	deleted_at: number | null;
	author_id: number;
	author_name: string;
	category_slug: string;
	category_name: string;
};

type CommentRow = {
	id: number;
	thread_id: number;
	author_id: number;
	parent_comment_id: number | null;
	body: string;
	body_html: string;
	status: ForumComment["status"];
	is_anonymous: number;
	reaction_count: number;
	created_at: number;
	edited_at: number | null;
	deleted_at: number | null;
	author_name: string;
};

function countReactions(
	targetType: "thread" | "comment",
	targetId: number,
): Partial<Record<ReactionEmoji, number>> {
	const table = targetType === "thread" ? "forum_thread_reactions" : "forum_comment_reactions";
	const keyCol = targetType === "thread" ? "thread_id" : "comment_id";
	const rows = sqlite
		.prepare(`SELECT emoji, COUNT(*) as c FROM ${table} WHERE ${keyCol} = ? GROUP BY emoji`)
		.all(targetId) as Array<{ emoji: ReactionEmoji; c: number }>;
	const out: Partial<Record<ReactionEmoji, number>> = {};
	for (const r of rows) out[r.emoji] = r.c;
	return out;
}

function truncateToWords(plain: string, maxWords: number): string {
	const words = plain.trim().split(/\s+/);
	if (words.length <= maxWords) return plain.trim();
	return `${words.slice(0, maxWords).join(" ")}…`;
}

export default async function ThreadDetailPage({ params }: PageProps) {
	const { categorie, slug } = await params;
	const row = sqlite
		.prepare(
			`SELECT t.*, u.name AS author_name,
			        c.slug AS category_slug, c.name AS category_name
			   FROM forum_threads t
			   JOIN profile_users u ON u.id = t.author_id
			   JOIN forum_categories c ON c.id = t.category_id
			  WHERE c.slug = ? AND t.slug = ?`,
		)
		.get(categorie, slug) as ThreadRow | undefined;
	if (!row) notFound();
	if (row.deleted_at) notFound();
	if (row.status === "hidden") notFound();

	const thread: ForumThread = {
		id: row.id,
		slug: row.slug,
		categoryId: row.category_id,
		categorySlug: row.category_slug,
		categoryName: row.category_name,
		title: row.title,
		excerpt: row.body.slice(0, 300),
		status: row.status,
		isPinned: row.is_pinned === 1,
		isLocked: row.is_locked === 1,
		country: row.country,
		authorName: row.is_anonymous === 1 ? "Anoniem lid" : row.author_name,
		authorSlug: null,
		authorLogoUrl: null,
		viewCount: row.view_count,
		commentCount: row.comment_count,
		reactionCount: row.reaction_count,
		lastActivityAt: row.last_activity_at,
		createdAt: row.created_at,
		body: row.body,
		bodyHtml: row.body_html,
		reactionCounts: countReactions("thread", row.id),
		updatedAt: row.updated_at,
		deletedAt: row.deleted_at,
	};

	const comments = sqlite
		.prepare(
			`SELECT c.*, u.name AS author_name
			   FROM forum_comments c
			   JOIN profile_users u ON u.id = c.author_id
			  WHERE c.thread_id = ? AND c.parent_comment_id IS NULL
			    AND c.deleted_at IS NULL AND c.status IN ('published','edited')
			  ORDER BY c.created_at ASC
			  LIMIT 50`,
		)
		.all(row.id) as CommentRow[];

	const session = await validateProfileSession();
	let viewerIsModerator = false;
	let subscription: {
		notificationLevel: NotificationLevel;
		digestFrequency: DigestFrequency;
	} | null = null;
	let myThreadReactions: ReactionEmoji[] = [];
	if (session) {
		const u = sqlite
			.prepare("SELECT is_moderator FROM profile_users WHERE id = ?")
			.get(session.id) as { is_moderator: number } | undefined;
		viewerIsModerator = u?.is_moderator === 1;
		const sub = sqlite
			.prepare(
				`SELECT notification_level, digest_frequency FROM forum_subscriptions
				  WHERE user_id = ? AND target_type='thread' AND target_id = ?`,
			)
			.get(session.id, row.id) as
			| { notification_level: NotificationLevel; digest_frequency: DigestFrequency }
			| undefined;
		if (sub)
			subscription = {
				notificationLevel: sub.notification_level,
				digestFrequency: sub.digest_frequency,
			};
		const tr = sqlite
			.prepare("SELECT emoji FROM forum_thread_reactions WHERE thread_id = ? AND user_id = ?")
			.all(row.id, session.id) as Array<{ emoji: ReactionEmoji }>;
		myThreadReactions = tr.map((r) => r.emoji);
	}

	const isPublicPreview = !session;
	const previewBody = isPublicPreview ? truncateToWords(row.body, PREVIEW_WORDS) : row.body;

	return (
		<article aria-labelledby="thread-title">
			<nav aria-label="Paden" className="mb-3 text-xs text-gray-500">
				<Link href="/community" className="hover:text-gray-700">
					Community
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<Link href={`/community/${thread.categorySlug}`} className="hover:text-gray-700">
					{thread.categoryName}
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">{thread.title}</span>
			</nav>

			<header className="mb-4 flex flex-wrap items-start justify-between gap-3">
				<h1 id="thread-title" className="text-2xl font-bold text-gray-900 sm:text-3xl">
					{thread.title}
				</h1>
				<ThreadActions
					threadId={thread.id}
					subscription={subscription}
					viewerIsLoggedIn={Boolean(session)}
					viewerIsModerator={viewerIsModerator}
					isPinned={thread.isPinned}
					isLocked={thread.isLocked}
				/>
			</header>

			<section className="rounded-lg border border-gray-200 bg-white p-4 sm:p-6">
				<PostAuthor
					name={thread.authorName}
					slug={thread.authorSlug}
					logoUrl={thread.authorLogoUrl}
					city={null}
					country={thread.country}
					createdAt={thread.createdAt}
					size={56}
				/>
				<div className="mt-4 text-[15px] leading-relaxed text-gray-800 whitespace-pre-wrap">
					{previewBody}
				</div>
				{isPublicPreview ? (
					<div className="mt-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
						Je leest een voorproefje.{" "}
						<Link href="/profiel/login" className="font-medium underline">
							Log in
						</Link>{" "}
						om het volledige bericht en alle reacties te lezen.
					</div>
				) : null}
				{!isPublicPreview ? (
					<div className="mt-4">
						<ReactionBar
							targetType="thread"
							targetId={thread.id}
							initialCounts={thread.reactionCounts}
							initialMyReactions={myThreadReactions}
							readOnly={!session}
						/>
					</div>
				) : null}
			</section>

			{!isPublicPreview ? (
				<>
					<ThreadSummary commentCount={thread.commentCount} />

					<section aria-labelledby="comments-heading" className="mt-8">
						<h2 id="comments-heading" className="mb-3 text-lg font-semibold text-gray-900">
							Reacties ({thread.commentCount})
						</h2>
						{comments.length === 0 ? (
							<p className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4 text-sm text-gray-700">
								Nog geen reacties. Wees de eerste.
							</p>
						) : (
							<ul className="space-y-6">
								{comments.map((c) => (
									<li key={c.id} className="rounded-lg border border-gray-200 bg-white p-4">
										<PostAuthor
											name={c.is_anonymous === 1 ? "Anoniem lid" : c.author_name}
											slug={null}
											logoUrl={null}
											city={null}
											country={null}
											createdAt={c.created_at}
											size={36}
										/>
										<div className="mt-3 whitespace-pre-wrap text-[15px] leading-relaxed text-gray-800">
											{c.body}
										</div>
									</li>
								))}
							</ul>
						)}
					</section>

					<section
						className="mt-8 rounded-lg border border-gray-200 bg-white p-4"
						aria-label="Nieuwe reactie"
					>
						{thread.isLocked ? (
							<div className="text-sm text-gray-600">
								Deze thread is gesloten door een moderator. Reageren is niet meer mogelijk.
							</div>
						) : session ? (
							<CommentForm threadId={thread.id} />
						) : (
							<div className="text-sm text-gray-600">
								<Link href="/profiel/login" className="font-medium text-[#0C7ABF] underline">
									Log in
								</Link>{" "}
								om te reageren.
							</div>
						)}
					</section>
				</>
			) : null}
		</article>
	);
}
