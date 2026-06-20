import BusinessLogo from "@/components/business-logo";
import {
	type MatchedBusiness,
	getVerifiedBusinessesForCategory,
	getVerifiedBusinessesForEntity,
} from "@/lib/article-business-matcher";
import Link from "next/link";

interface VerifiedBusinessesSectionProps {
	articleCategory?: string;
	articleTitle?: string;
	articleExcerpt?: string | null;
	articleMetaDescription?: string | null;
	entityType?: string;
	entityId?: number;
	excludeBusinessId?: number;
}

function VerifiedBusinessCard({ business }: { business: MatchedBusiness }) {
	const firstLine = business.shortDescription
		? business.shortDescription.length > 80
			? `${business.shortDescription.slice(0, 80).trimEnd()}...`
			: business.shortDescription
		: null;

	return (
		<Link
			href={`/bedrijvengids/${business.slug}`}
			className="group flex items-start gap-3 rounded-xl border border-white/60 bg-white/70 p-4 backdrop-blur-sm transition-all hover:border-[#0C7ABF]/20 hover:bg-white hover:shadow-md"
		>
			<div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-100 bg-white">
				<BusinessLogo
					src={business.logoUrl}
					alt={`${business.name} logo`}
					size={48}
					name={business.name}
					category={business.categories?.[0]}
				/>
			</div>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-1.5">
					<h3 className="truncate text-sm font-semibold text-gray-900 group-hover:text-[#0C7ABF]">
						{business.name}
					</h3>
					<span
						className="inline-flex shrink-0 items-center justify-center rounded-full bg-emerald-100 p-0.5"
						title="Geverifieerd profiel"
					>
						<svg
							className="h-3 w-3 text-emerald-600"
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
					</span>
				</div>
				{business.city && (
					<p className="mt-0.5 flex items-center gap-1 text-xs text-gray-500">
						<svg
							aria-hidden="true"
							className="h-3 w-3"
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
						{business.city}
					</p>
				)}
				{firstLine && <p className="mt-1 line-clamp-1 text-xs text-gray-600">{firstLine}</p>}
			</div>
		</Link>
	);
}

function UnverifiedListItem({ business }: { business: MatchedBusiness }) {
	return (
		<Link
			href={`/bedrijvengids/${business.slug}`}
			className="group flex items-center justify-between gap-3 border-b border-gray-200 py-2.5 last:border-b-0"
		>
			<div className="min-w-0 flex-1">
				<span className="truncate text-sm font-medium text-gray-700 group-hover:text-[#0C7ABF] group-hover:underline">
					{business.name}
				</span>
				{business.city && <span className="ml-2 text-xs text-gray-400">{business.city}</span>}
			</div>
			<svg
				aria-hidden="true"
				className="h-4 w-4 shrink-0 text-gray-300 group-hover:text-[#0C7ABF]"
				fill="none"
				viewBox="0 0 24 24"
				strokeWidth={1.5}
				stroke="currentColor"
			>
				<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
			</svg>
		</Link>
	);
}

export default function VerifiedBusinessesSection({
	articleCategory,
	articleTitle,
	articleExcerpt,
	articleMetaDescription,
	entityType,
	entityId,
	excludeBusinessId,
}: VerifiedBusinessesSectionProps) {
	let verified: MatchedBusiness[] = [];
	let unverified: MatchedBusiness[] = [];

	if (entityType && entityId !== undefined) {
		const result = getVerifiedBusinessesForEntity(entityType, entityId);
		verified = result.verified;
		unverified = result.unverified;
	} else if (articleCategory) {
		const result = getVerifiedBusinessesForCategory(
			articleCategory,
			excludeBusinessId,
			articleTitle,
			articleExcerpt,
			articleMetaDescription,
		);
		verified = result.verified;
		unverified = result.unverified;
	} else {
		return null;
	}

	if (verified.length === 0) return null;

	return (
		<section className="mt-12 rounded-2xl bg-gradient-to-br from-[#EFF8FF] via-[#F0F7FF] to-[#F8FBFF] px-6 py-10 sm:px-8">
			<div className="mb-6 text-center">
				<h2 className="text-xl font-bold text-gray-900">Bedrijven in de Kempen</h2>
				<p className="mt-1.5 text-sm text-gray-500">
					Geverifieerde ondernemers uit onze bedrijvengids
				</p>
			</div>

			<div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
				{verified.map((business) => (
					<VerifiedBusinessCard key={business.id} business={business} />
				))}
			</div>

			{unverified.length > 0 && (
				<div className="mt-6 rounded-xl bg-white/50 px-5 py-3 backdrop-blur-sm">
					<p className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
						Meer uit de bedrijvengids
					</p>
					<div>
						{unverified.map((business) => (
							<UnverifiedListItem key={business.id} business={business} />
						))}
					</div>
				</div>
			)}

			<div className="mt-8 flex flex-wrap items-center justify-center gap-4 text-center">
				<Link
					href="/profiel-claimen"
					className="inline-flex items-center gap-1.5 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all hover:bg-[#0a6aa3] hover:shadow-md"
				>
					Ook hierbij staan?
				</Link>
				<Link
					href="/bedrijvengids"
					className="text-sm font-medium text-gray-500 underline underline-offset-4 hover:text-gray-700"
				>
					Bekijk alle bedrijven
				</Link>
			</div>
		</section>
	);
}
