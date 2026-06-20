import PostAuthor, { formatRelative } from "@/components/community/PostAuthor";
import type { ForumThreadSummary } from "@/lib/community/types";
import Link from "next/link";

interface ThreadCardProps {
	thread: ForumThreadSummary;
	/** Toon ongelezen-dot links van titel. */
	hasNewActivity?: boolean;
}

/**
 * Compact kaart in thread-lijsten.
 *
 * Gedrag:
 *   - Hele oppervlakte is klikbaar (link naar detail).
 *   - Titel + 2-regel excerpt.
 *   - Meta: auteur · gemeente · tijd · reactie-count.
 *   - Pinned/locked status visueel geprefixeerd.
 *
 * Server-Component-safe (geen onClick/onChange, geen "use client").
 */
export default function ThreadCard({ thread, hasNewActivity = false }: ThreadCardProps) {
	const href = `/community/${thread.categorySlug}/${thread.slug}`;
	return (
		<Link
			href={href}
			className="group block rounded-lg border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-md"
		>
			<div className="flex items-start gap-3">
				{hasNewActivity ? (
					<span
						aria-label="Nieuwe activiteit"
						className="mt-2 inline-block h-2 w-2 shrink-0 rounded-full bg-[#0C7ABF]"
					/>
				) : null}
				<div className="min-w-0 flex-1">
					<div className="flex items-start justify-between gap-2">
						<h3 className="text-base font-semibold text-gray-900 group-hover:text-[#0C7ABF]">
							{thread.isPinned ? (
								<span aria-hidden="true" className="mr-1 text-amber-700">
									📌
								</span>
							) : null}
							{thread.title}
							{thread.isLocked ? (
								<span
									className="ml-2 rounded-full border border-slate-200 bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700 align-middle"
									aria-label="Gesloten"
								>
									Gesloten
								</span>
							) : null}
						</h3>
					</div>
					<div className="mt-2">
						<PostAuthor
							name={thread.authorName}
							slug={thread.authorSlug}
							logoUrl={thread.authorLogoUrl}
							city={null}
							country={thread.country}
							createdAt={thread.createdAt}
							size={36}
							compact={false}
						/>
					</div>
					{thread.excerpt ? (
						<p className="mt-2 line-clamp-2 text-sm text-gray-600">{thread.excerpt}</p>
					) : null}
					<div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-gray-500">
						{thread.commentCount > 0 ? (
							<>
								<span>
									{thread.commentCount} {thread.commentCount === 1 ? "reactie" : "reacties"}
								</span>
								<span>·</span>
								<span>Laatste activiteit {formatRelative(thread.lastActivityAt)}</span>
							</>
						) : (
							<span className="font-medium text-[#0A6BA8]">
								Nieuw — wees de eerste die reageert
							</span>
						)}
						{thread.reactionCount > 0 ? (
							<>
								<span>·</span>
								<span>{thread.reactionCount} reacties met emoji</span>
							</>
						) : null}
					</div>
				</div>
			</div>
		</Link>
	);
}
