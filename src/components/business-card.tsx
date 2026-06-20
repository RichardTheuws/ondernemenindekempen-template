import BusinessLogo from "@/components/business-logo";
import Link from "next/link";

interface Business {
	name: string;
	slug: string;
	shortDescription: string;
	city: string;
	categories: string[];
	logoUrl?: string;
	isClaimed: boolean;
	/** Optional activity hint for "Recent actief"-style listings, e.g. "Geclaimd 4 mei". */
	activityLabel?: string;
}

interface BusinessCardProps {
	business: Business;
}

export default function BusinessCard({ business }: BusinessCardProps) {
	const displayCategories = business.categories.slice(0, 3);

	return (
		<Link
			href={`/bedrijvengids/${business.slug}`}
			className="group block rounded-lg border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:shadow-md sm:p-6"
		>
			<div className="flex items-start gap-3 sm:gap-4">
				{/* Logo */}
				<div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-100 bg-gray-50">
					<BusinessLogo
						src={business.logoUrl ?? null}
						alt={`${business.name} logo`}
						size={64}
						name={business.name}
						category={business.categories?.[0]}
					/>
				</div>

				{/* Content */}
				<div className="min-w-0 flex-1">
					<div className="flex items-start justify-between gap-2">
						<h3 className="text-base font-semibold text-gray-900">{business.name}</h3>
						<svg
							aria-hidden="true"
							className="mt-0.5 h-4 w-4 shrink-0 text-gray-300 transition-transform group-hover:translate-x-0.5 group-hover:text-gray-500"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</div>
					{business.activityLabel && (
						<p className="mt-0.5 text-[11px] font-medium text-[#0C7ABF]">
							{business.activityLabel}
						</p>
					)}
					<div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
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
						<span>{business.city}</span>
						{business.isClaimed && (
							<span
								className="ml-1 inline-flex items-center gap-0.5 rounded-full bg-emerald-50 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700"
								title="Geverifieerd profiel"
							>
								<svg
									className="h-2.5 w-2.5"
									viewBox="0 0 20 20"
									fill="currentColor"
									aria-hidden="true"
								>
									<path
										fillRule="evenodd"
										d="M16.704 4.153a.75.75 0 01.143 1.052l-8 10.5a.75.75 0 01-1.127.075l-4-4a.75.75 0 011.06-1.06l3.366 3.365 7.507-9.84a.75.75 0 011.05-.143z"
										clipRule="evenodd"
									/>
								</svg>
								Geverifieerd
							</span>
						)}
					</div>
					<p className="mt-2 line-clamp-2 text-sm text-gray-600">{business.shortDescription}</p>

					{/* Category Badges */}
					{displayCategories.length > 0 && (
						<div className="mt-3 flex flex-wrap gap-1.5">
							{displayCategories.map((category) => (
								<span
									key={category}
									className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600"
								>
									{category}
								</span>
							))}
						</div>
					)}
				</div>
			</div>
		</Link>
	);
}
