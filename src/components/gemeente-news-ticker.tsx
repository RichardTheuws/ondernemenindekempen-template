"use client";

import { useState } from "react";

type GemeenteNewsItem = {
	id: number;
	title: string;
	externalUrl: string | null;
	publishedAt: string | null;
};

interface GemeenteNewsSectionProps {
	items: GemeenteNewsItem[];
}

const formatDate = (dateStr: string | null) => {
	if (!dateStr) return "";
	const date = new Date(dateStr);
	return date.toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "short",
		year: "numeric",
	});
};

export default function GemeenteNewsTicker({ items }: GemeenteNewsSectionProps) {
	const [expanded, setExpanded] = useState(false);

	if (items.length === 0) return null;

	const visibleItems = expanded ? items.slice(0, 10) : items.slice(0, 3);
	const hiddenCount = Math.min(items.length, 10) - 3;
	const hasMore = items.length > 3;

	return (
		<section className="mb-8 overflow-hidden rounded-lg border border-gray-200 bg-white">
			<div className="border-b border-gray-100 px-4 py-2">
				<span className="text-xs font-semibold uppercase tracking-wider text-gray-500">
					Gemeentenieuws
				</span>
			</div>
			<div className="divide-y divide-gray-100">
				{visibleItems.map((item) => {
					const isLink = !!item.externalUrl;
					const Tag = isLink ? "a" : "div";
					const linkProps = isLink
						? {
								href: item.externalUrl as string,
								target: "_blank" as const,
								rel: "noopener noreferrer",
							}
						: {};

					return (
						<Tag
							key={item.id}
							{...linkProps}
							className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-gray-50"
						>
							<span
								className="mt-1.5 block h-2 w-2 shrink-0 rounded-full bg-sky-500"
								aria-hidden="true"
							/>
							<div className="min-w-0 flex-1">
								<p className="truncate text-sm font-medium text-gray-900">{item.title}</p>
								{item.publishedAt && (
									<p className="mt-0.5 text-xs text-gray-500">{formatDate(item.publishedAt)}</p>
								)}
							</div>
							{isLink && (
								<svg
									aria-hidden="true"
									className="mt-1 h-3.5 w-3.5 shrink-0 text-gray-400"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={2}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
									/>
								</svg>
							)}
						</Tag>
					);
				})}
			</div>
			{hasMore && (
				<div className="border-t border-gray-100 px-4 py-2">
					<button
						type="button"
						onClick={() => setExpanded(!expanded)}
						className="flex w-full items-center justify-center gap-1.5 text-xs font-medium text-gray-500 transition-colors hover:text-gray-700"
					>
						<svg
							aria-hidden="true"
							className={`h-3.5 w-3.5 transition-transform ${expanded ? "rotate-180" : ""}`}
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={2}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
						</svg>
						{expanded ? "Toon minder" : `Toon meer berichten (${hiddenCount})`}
					</button>
				</div>
			)}
		</section>
	);
}
