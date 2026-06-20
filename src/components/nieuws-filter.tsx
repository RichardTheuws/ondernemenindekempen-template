"use client";

import { SOURCE_TYPE_LABELS, type SourceType } from "@/lib/feeds/source-types";
import Link from "next/link";

interface NieuwsFilterProps {
	/** The currently active source-type filter (URL param `type`). */
	activeType: SourceType | "";
	/** Country filter, preserved when switching type. */
	land: "" | "nl" | "be";
	/** Available types with their counts (only render those with items). */
	availableTypes: Array<{ type: SourceType; count: number }>;
}

/**
 * Build the href for a /nieuws filter chip. Exported separately so the URL
 * shape is unit-testable without rendering React.
 */
export function buildNieuwsFilterHref(land: "" | "nl" | "be", type: SourceType | ""): string {
	const params = new URLSearchParams();
	if (land) params.set("land", land);
	if (type) params.set("type", type);
	const qs = params.toString();
	return qs ? `/nieuws?${qs}` : "/nieuws";
}

/**
 * Source-type chips for /nieuws (gemeente / vereniging / regionaal / etc).
 * Renders as Next.js <Link>s so URL state is shareable and the page renders
 * server-side per filter (matches existing `land` chip pattern).
 */
export default function NieuwsFilter({ activeType, land, availableTypes }: NieuwsFilterProps) {
	if (availableTypes.length <= 1) return null;

	return (
		<div className="mb-6 flex flex-wrap items-center gap-2">
			<span className="text-xs text-gray-500">Bron:</span>
			<Link
				href={buildNieuwsFilterHref(land, "")}
				className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
					!activeType
						? "border-gray-900 bg-gray-900 text-white"
						: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
				}`}
			>
				Alle
			</Link>
			{availableTypes.map(({ type, count }) => (
				<Link
					key={type}
					href={buildNieuwsFilterHref(land, type)}
					className={`rounded-full border px-3 py-1 text-xs font-medium transition-all ${
						activeType === type
							? "border-gray-900 bg-gray-900 text-white"
							: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
					}`}
				>
					{SOURCE_TYPE_LABELS[type]}
					<span className="ml-1 opacity-60">{count}</span>
				</Link>
			))}
		</div>
	);
}
