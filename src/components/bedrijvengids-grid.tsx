"use client";

import BusinessCard from "@/components/business-card";
import { useInfiniteScroll } from "@/hooks/use-infinite-scroll";

interface BusinessCardData {
	name: string;
	slug: string;
	shortDescription: string;
	city: string;
	categories: string[];
	logoUrl?: string;
	isClaimed: boolean;
}

interface BedrijvengidsGridProps {
	initialItems: BusinessCardData[];
	totalCount: number;
	pageSize: number;
	fetchUrl: string;
	startPage?: number;
}

export default function BedrijvengidsGrid({
	initialItems,
	totalCount,
	pageSize,
	fetchUrl,
	startPage,
}: BedrijvengidsGridProps) {
	const { extraItems, loading, hasMore, sentinelRef } = useInfiniteScroll<BusinessCardData>({
		pageSize,
		totalCount,
		fetchUrl,
		startPage,
	});

	const allItems = [...initialItems, ...extraItems];

	return (
		<>
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
				{allItems.map((business) => (
					<BusinessCard key={business.slug} business={business} />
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
							Meer bedrijven laden...
						</div>
					)}
				</div>
			)}

			{!hasMore && allItems.length > pageSize && (
				<p className="mt-8 text-center text-sm text-gray-400">
					Alle {totalCount} bedrijven geladen
				</p>
			)}
		</>
	);
}
