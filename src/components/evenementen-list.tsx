"use client";

import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";
import { cleanFeedText } from "@/lib/text-utils";
import Image from "next/image";
import Link from "next/link";

interface SerializedEvent {
	id: number;
	title: string;
	slug: string | null;
	startDate: string;
	location: string | null;
	description: string | null;
	entityName: string;
	eventType: string | null;
	costType: string | null;
	costDescription: string | null;
	gemeenteSlug: string | null;
	gemeenteName: string | null;
	isExternal: boolean;
	externalUrl: string | null;
	sourceName: string | null;
	imageUrl: string | null;
}

/**
 * Strip meta-information prefix from feed event descriptions.
 * Feed items sometimes contain "Type: Opleiding | Prijs: ..." as a prefix.
 */
function stripDescriptionMeta(description: string | null): string | null {
	if (!description) return null;
	// Strip HTML, decode entities, remove "Type: ... | " and "Prijs: ... | " prefixes
	const cleaned = cleanFeedText(description);
	const stripped = cleaned.replace(/^(?:Prijs:\s*[^|]*\|?\s*)*/i, "").trim();
	return stripped || null;
}

const eventTypeLabels: Record<string, string> = {
	netwerkborrel: "Netwerkborrel",
	workshop: "Workshop",
	lezing: "Lezing",
	markt: "Markt",
	overig: "Overig",
};

function formatDate(isoString: string): string {
	return new Date(isoString).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

interface EvenementenListProps {
	initialItems: SerializedEvent[];
	totalCount: number;
	pageSize: number;
	fetchUrl: string;
}

function EventCard({ event }: { event: SerializedEvent }) {
	const href =
		event.isExternal && event.externalUrl ? event.externalUrl : `/evenementen/${event.slug}`;
	const linkProps = event.isExternal
		? { target: "_blank" as const, rel: "noopener noreferrer" }
		: {};
	const borderAccent =
		event.eventType === "netwerkborrel"
			? "border-l-gray-400"
			: event.eventType === "workshop"
				? "border-l-gray-600"
				: event.eventType === "lezing"
					? "border-l-gray-500"
					: "border-l-gray-200";
	const date = new Date(event.startDate);

	return (
		<Link
			href={href}
			{...linkProps}
			className={`flex flex-col gap-3 rounded-lg border border-gray-200 border-l-4 sm:flex-row sm:gap-5 ${borderAccent} bg-white p-5 transition-all hover:border-gray-300 hover:shadow-sm`}
		>
			<div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-100 text-center">
				<span className="text-lg font-bold leading-none text-gray-900">{date.getDate()}</span>
				<span className="mt-0.5 text-xs uppercase text-gray-500">
					{date.toLocaleDateString("nl-NL", { month: "short" })}
				</span>
			</div>
			<div className="min-w-0 flex-1">
				<div className="flex flex-wrap items-center gap-2">
					<h3 className="font-semibold text-gray-900">{event.title}</h3>
					{event.eventType && event.eventType !== "overig" && (
						<span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600">
							{eventTypeLabels[event.eventType] ?? event.eventType}
						</span>
					)}
					{event.costType === "free" && (
						<span className="rounded bg-green-50 px-1.5 py-0.5 text-xs font-medium text-green-700">
							Gratis
						</span>
					)}
					{event.costType === "paid" && event.costDescription && (
						<span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-600">
							{event.costDescription}
						</span>
					)}
					{event.isExternal && (
						<span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs font-medium text-gray-500">
							Extern
						</span>
					)}
				</div>
				<div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-gray-500">
					<span>{formatDate(event.startDate)}</span>
					{event.location && (
						<>
							<span aria-hidden="true">|</span>
							<span className="flex items-center gap-1">
								<svg
									aria-hidden="true"
									className="h-3.5 w-3.5"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
									/>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
									/>
								</svg>
								{event.location}
							</span>
						</>
					)}
					{event.gemeenteName && (
						<>
							<span aria-hidden="true">|</span>
							<span className="rounded bg-gray-50 px-1.5 py-0.5 text-xs">{event.gemeenteName}</span>
						</>
					)}
					<span aria-hidden="true">|</span>
					<span>{event.entityName}</span>
				</div>
				{stripDescriptionMeta(event.description) && (
					<p className="mt-1.5 line-clamp-2 text-sm text-gray-500">
						{stripDescriptionMeta(event.description)}
					</p>
				)}
			</div>
			{event.imageUrl &&
				(event.isExternal ? (
					/* eslint-disable-next-line @next/next/no-img-element */
					<img
						src={event.imageUrl}
						alt={event.title}
						className="h-16 w-20 shrink-0 rounded-md object-cover sm:h-20 sm:w-28"
					/>
				) : (
					<Image
						src={event.imageUrl}
						alt={event.title}
						width={112}
						height={80}
						className="h-16 w-20 shrink-0 rounded-md object-cover sm:h-20 sm:w-28"
						sizes="(max-width: 640px) 80px, 112px"
					/>
				))}
		</Link>
	);
}

export default function EvenementenList({
	initialItems,
	totalCount,
	pageSize,
	fetchUrl,
}: EvenementenListProps) {
	const { extraItems, loading, hasMore, sentinelRef } = useInfiniteScroll<SerializedEvent>({
		pageSize,
		totalCount,
		fetchUrl,
	});

	const allItems = [...initialItems, ...extraItems];

	return (
		<>
			<div className="space-y-4">
				{allItems.map((event) => (
					<EventCard key={event.id} event={event} />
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
							Meer evenementen laden...
						</div>
					)}
				</div>
			)}

			{!hasMore && allItems.length > pageSize && (
				<p className="mt-8 text-center text-sm text-gray-400">
					Alle {totalCount} evenementen geladen
				</p>
			)}
		</>
	);
}
