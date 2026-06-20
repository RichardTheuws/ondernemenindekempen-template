"use client";

import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { cleanFeedText } from "@/lib/text-utils";
import Image from "next/image";
import Link from "next/link";

interface SerializedNewsItem {
	id: number;
	title: string;
	slug: string | null;
	content: string;
	imageUrl: string | null;
	publishedAt: string | null;
	entityName: string;
	isExternal: boolean;
	externalUrl: string | null;
	sourceName: string | null;
}

interface NieuwsGridProps {
	initialItems: SerializedNewsItem[];
	totalCount: number;
	pageSize: number;
	fetchUrl?: string;
}

function formatDate(isoString: string | null): string {
	if (!isoString) return "";
	return new Date(isoString).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

function NewsCard({ item, isFirst }: { item: SerializedNewsItem; isFirst: boolean }) {
	const cleaned = cleanFeedText(item.content);
	const excerpt = cleaned.length > 200 ? `${cleaned.slice(0, 200)}...` : cleaned;
	const href = item.isExternal && item.externalUrl ? item.externalUrl : `/nieuws/${item.slug}`;
	const linkProps = item.isExternal
		? { target: "_blank" as const, rel: "noopener noreferrer" }
		: {};

	return (
		<Link
			href={href}
			{...linkProps}
			className={`block rounded-lg border border-gray-200 bg-white p-6 transition-all hover:border-gray-300 hover:shadow-sm ${
				isFirst ? "md:col-span-2" : ""
			}`}
		>
			{item.imageUrl && (
				<div
					className={`mb-4 overflow-hidden rounded-md ${isFirst ? "md:-mx-6 md:-mt-6 md:mb-6 md:rounded-t-lg md:rounded-b-none" : ""}`}
				>
					{item.isExternal ? (
						/* eslint-disable-next-line @next/next/no-img-element */
						<img
							src={item.imageUrl}
							alt=""
							loading="lazy"
							className={`w-full object-cover ${isFirst ? "h-32 sm:h-48 md:h-64" : "h-32 sm:h-48"}`}
						/>
					) : (
						<Image
							src={item.imageUrl}
							alt=""
							width={isFirst ? 1200 : 600}
							height={isFirst ? 400 : 300}
							className={`w-full object-cover ${isFirst ? "h-32 sm:h-48 md:h-64" : "h-32 sm:h-48"}`}
						/>
					)}
				</div>
			)}
			<div className="mb-2 flex flex-wrap items-center gap-2 text-xs text-gray-400">
				<time dateTime={item.publishedAt ?? undefined}>{formatDate(item.publishedAt)}</time>
				<span aria-hidden="true">|</span>
				<span>{item.entityName}</span>
				{item.isExternal && (
					<span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-500">
						Extern
					</span>
				)}
			</div>
			<h2 className={`font-semibold text-gray-900 ${isFirst ? "text-xl" : "text-lg"}`}>
				{item.title}
			</h2>
			{excerpt && (
				<p className={`mt-2 text-sm text-gray-600 ${isFirst ? "line-clamp-4" : "line-clamp-3"}`}>
					{excerpt}
				</p>
			)}
		</Link>
	);
}

export default function NieuwsGrid({
	initialItems,
	totalCount,
	pageSize,
	fetchUrl = "/api/nieuws",
}: NieuwsGridProps) {
	const { extraItems, loading, hasMore, sentinelRef } = useInfiniteScroll<SerializedNewsItem>({
		pageSize,
		totalCount,
		fetchUrl,
	});

	const allItems = [...initialItems, ...extraItems];

	return (
		<>
			<div className="grid gap-3 sm:gap-6 md:grid-cols-2">
				{allItems.map((item, index) => (
					<NewsCard key={item.id} item={item} isFirst={index === 0} />
				))}
			</div>

			{hasMore && (
				<div ref={sentinelRef} className="mt-8 flex justify-center">
					{loading && (
						<div className="flex items-center gap-2 text-sm text-gray-400">
							<svg
								className="h-4 w-4 animate-spin"
								viewBox="0 0 24 24"
								fill="none"
								aria-hidden="true"
							>
								<circle
									className="opacity-25"
									cx="12"
									cy="12"
									r="10"
									stroke="currentColor"
									strokeWidth="4"
								/>
								<path
									className="opacity-75"
									fill="currentColor"
									d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
								/>
							</svg>
							Meer nieuws laden...
						</div>
					)}
				</div>
			)}

			{!hasMore && allItems.length > pageSize && (
				<p className="mt-8 text-center text-sm text-gray-400">
					Alle {totalCount} berichten geladen
				</p>
			)}
		</>
	);
}
