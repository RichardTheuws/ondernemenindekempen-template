import Link from "next/link";

interface PaginationProps {
	currentPage: number;
	totalPages: number;
	basePath: string;
	searchParams?: Record<string, string>;
}

/**
 * Build the URL for a given page number, preserving existing search params.
 * Page 1 omits the `pagina` param for cleaner URLs.
 */
function buildPageUrl(
	basePath: string,
	page: number,
	searchParams?: Record<string, string>,
): string {
	const params = new URLSearchParams();

	if (searchParams) {
		for (const [key, value] of Object.entries(searchParams)) {
			if (value && key !== "pagina") {
				params.set(key, value);
			}
		}
	}

	if (page > 1) {
		params.set("pagina", String(page));
	}

	const qs = params.toString();
	return qs ? `${basePath}?${qs}` : basePath;
}

/**
 * Calculate which page numbers to show.
 * Shows first 2, last 2, and 2 around current page with ... gaps.
 */
/**
 * Each entry is either a page number or an ellipsis keyed by position.
 * Using a string key for ellipsis avoids array-index-as-key lint issues.
 */
type PageEntry = { type: "page"; page: number } | { type: "ellipsis"; key: string };

function getVisiblePages(currentPage: number, totalPages: number): PageEntry[] {
	if (totalPages <= 7) {
		return Array.from({ length: totalPages }, (_, i) => ({
			type: "page" as const,
			page: i + 1,
		}));
	}

	const pages = new Set<number>();

	// First 2
	pages.add(1);
	pages.add(2);

	// Last 2
	pages.add(totalPages - 1);
	pages.add(totalPages);

	// 2 around current
	for (let i = currentPage - 2; i <= currentPage + 2; i++) {
		if (i >= 1 && i <= totalPages) {
			pages.add(i);
		}
	}

	const sorted = [...pages].sort((a, b) => a - b);
	const result: PageEntry[] = [];

	for (let i = 0; i < sorted.length; i++) {
		if (i > 0 && sorted[i] - sorted[i - 1] > 1) {
			result.push({ type: "ellipsis", key: `ellipsis-after-${sorted[i - 1]}` });
		}
		result.push({ type: "page", page: sorted[i] });
	}

	return result;
}

/**
 * Server-rendered HTML pagination for SEO crawlability.
 * Renders <a> tags that Googlebot can follow to discover all listing pages.
 */
export default function Pagination({
	currentPage,
	totalPages,
	basePath,
	searchParams,
}: PaginationProps) {
	if (totalPages <= 1) {
		return null;
	}

	const visiblePages = getVisiblePages(currentPage, totalPages);

	return (
		<nav aria-label="Paginering" className="flex items-center justify-center gap-1 py-8">
			{/* Previous page */}
			{currentPage > 1 ? (
				<Link
					href={buildPageUrl(basePath, currentPage - 1, searchParams)}
					className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-600 hover:text-gray-900 sm:px-2 sm:py-1"
					aria-label="Vorige pagina"
				>
					&laquo;
				</Link>
			) : (
				<span
					className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-300 sm:px-2 sm:py-1"
					aria-hidden="true"
				>
					&laquo;
				</span>
			)}

			{/* Page numbers */}
			{visiblePages.map((entry) => {
				if (entry.type === "ellipsis") {
					return (
						<span
							key={entry.key}
							className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-400 sm:px-2 sm:py-1"
							aria-hidden="true"
						>
							&hellip;
						</span>
					);
				}

				if (entry.page === currentPage) {
					return (
						<span
							key={entry.page}
							className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm font-bold text-gray-900 sm:px-2 sm:py-1"
							aria-current="page"
						>
							{entry.page}
						</span>
					);
				}

				return (
					<Link
						key={entry.page}
						href={buildPageUrl(basePath, entry.page, searchParams)}
						className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-600 hover:text-gray-900 sm:px-2 sm:py-1"
					>
						{entry.page}
					</Link>
				);
			})}

			{/* Next page */}
			{currentPage < totalPages ? (
				<Link
					href={buildPageUrl(basePath, currentPage + 1, searchParams)}
					className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-600 hover:text-gray-900 sm:px-2 sm:py-1"
					aria-label="Volgende pagina"
				>
					&raquo;
				</Link>
			) : (
				<span
					className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center px-3 py-2.5 text-sm text-gray-300 sm:px-2 sm:py-1"
					aria-hidden="true"
				>
					&raquo;
				</span>
			)}
		</nav>
	);
}
