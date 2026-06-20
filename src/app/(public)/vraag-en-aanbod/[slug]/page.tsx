import ListingCard from "@/components/classifieds/ListingCard";
import ListingContactBar from "@/components/classifieds/ListingContactBar";
import ListingModActions from "@/components/classifieds/ListingModActions";
import PriceCard from "@/components/classifieds/PriceCard";
import TypeBadge from "@/components/classifieds/TypeBadge";
import PostAuthor from "@/components/community/PostAuthor";
import { isClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { type ListingRow, toListingFull, toListingSummary } from "@/lib/classifieds/helpers";
import type { ClassifiedsListingSummary } from "@/lib/classifieds/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

type PageProps = {
	params: Promise<{ slug: string }>;
};

function fetchBySlug(slug: string): ListingRow | undefined {
	return sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE l.slug = ?`,
		)
		.get(slug) as ListingRow | undefined;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const row = fetchBySlug(slug);
	if (!row) return { title: "Listing niet gevonden" };
	return {
		title: row.title,
		description: row.description.slice(0, 160),
	};
}

export default async function ListingDetailPage({ params }: PageProps) {
	const enabled = await isClassifiedsEnabled();
	if (!enabled) {
		return (
			<section className="mx-auto max-w-3xl py-12">
				<h1 className="text-2xl font-bold text-gray-900">Vraag & aanbod</h1>
				<p className="mt-4 text-sm text-gray-700">
					Deze rubriek is momenteel niet beschikbaar.{" "}
					<Link href="/community" className="font-medium text-[#0C7ABF] underline">
						Bekijk de community
					</Link>{" "}
					om op de hoogte te blijven.
				</p>
			</section>
		);
	}

	const { slug } = await params;
	const row = fetchBySlug(slug);
	if (!row || row.deleted_at) notFound();
	// Hidden listings: 404 voor publiek — mods zien ze via admin-UI.
	if (row.status === "hidden") notFound();

	const listing = toListingFull(row);
	const session = await validateProfileSession();
	let viewerIsModerator = false;
	if (session) {
		const u = sqlite
			.prepare("SELECT is_moderator FROM profile_users WHERE id = ?")
			.get(session.id) as { is_moderator: number } | undefined;
		viewerIsModerator = u?.is_moderator === 1;
	}

	const now = Math.floor(Date.now() / 1000);
	const isExpired = listing.validUntil < now;
	const isClosed = listing.status === "closed";

	// Related — 4 listings van zelfde author of categorie, exclusief deze listing.
	const relatedRows = sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE l.id != ?
			    AND l.status = 'published' AND l.deleted_at IS NULL
			    AND l.valid_until > ?
			    AND (l.author_id = ? OR l.category_id = ?)
			  ORDER BY l.created_at DESC
			  LIMIT 3`,
		)
		.all(row.id, now, row.author_id, row.category_id ?? -1) as ListingRow[];
	const related: ClassifiedsListingSummary[] = relatedRows.map(toListingSummary);

	const heroImage = listing.images[0] ? `/api/uploads/${listing.images[0].path}` : null;

	return (
		<article
			aria-labelledby="listing-title"
			className="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6 lg:px-8"
		>
			{/* Breadcrumb — consistent met kennisbank */}
			<nav aria-label="Paden" className="mb-4 text-xs text-gray-500">
				<Link href="/vraag-en-aanbod" className="hover:text-gray-700">
					Vraag & aanbod
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">
					{listing.title.length > 40 ? `${listing.title.slice(0, 40)}…` : listing.title}
				</span>
			</nav>

			{isExpired || isClosed ? (
				<div className="mb-5 rounded-xl border border-gray-300 bg-gray-50 p-4 text-sm text-gray-700">
					<p className="font-semibold">
						{isClosed
							? "Deze plaatsing is gesloten door de ondernemer."
							: "Deze plaatsing is verlopen."}
					</p>
					<p className="mt-1">
						Het bedrijf is mogelijk nog wel actief op OidK.{" "}
						{listing.authorSlug ? (
							<Link
								href={`/bedrijvengids/${listing.authorSlug}`}
								className="font-medium text-[#0C7ABF] underline"
							>
								Bekijk hun profiel
							</Link>
						) : null}
					</p>
				</div>
			) : null}

			<div className="grid gap-6 lg:grid-cols-[3fr_2fr]">
				<div>
					{/* Type-badge + titel-sectie */}
					<div className="flex items-start gap-2">
						<TypeBadge type={listing.type} />
						{listing.categoryName ? (
							<span className="text-xs text-gray-500">· {listing.categoryName}</span>
						) : null}
					</div>
					<h1
						id="listing-title"
						className="mt-3 text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
					>
						{listing.title}
					</h1>
					<div className="mt-4 border-b border-gray-100 pb-5">
						<PostAuthor
							name={listing.authorName}
							slug={listing.authorSlug ?? null}
							logoUrl={listing.authorLogoUrl ?? null}
							city={listing.gemeenteName ?? null}
							country={listing.country}
							createdAt={listing.createdAt}
							size={48}
						/>
					</div>

					{heroImage ? (
						<div className="mt-6 overflow-hidden rounded-xl border border-gray-200 shadow-sm">
							{/* eslint-disable-next-line @next/next/no-img-element */}
							<img src={heroImage} alt={listing.title} className="h-auto w-full object-cover" />
						</div>
					) : null}
					{listing.images.length > 1 ? (
						<div className="mt-3 grid grid-cols-3 gap-2">
							{listing.images.slice(1).map((img) => (
								// eslint-disable-next-line @next/next/no-img-element
								<img
									key={img.id}
									src={`/api/uploads/${img.path}`}
									alt={listing.title}
									className="aspect-square w-full rounded-lg border border-gray-100 object-cover"
								/>
							))}
						</div>
					) : null}

					<div
						className="prose prose-sm mt-7 max-w-none text-[15px] leading-relaxed text-gray-800"
						dangerouslySetInnerHTML={{ __html: listing.descriptionHtml }}
					/>
				</div>

				{/* Sticky sidebar op desktop met prijs + mod-acties */}
				<aside className="lg:sticky lg:top-6 lg:self-start">
					<div className="space-y-4">
						<PriceCard
							priceCents={listing.priceCents}
							priceVatIncluded={listing.priceVatIncluded}
							validUntil={listing.validUntil}
							variant="prominent"
						/>
						{viewerIsModerator ? (
							<div className="flex flex-wrap items-center gap-2">
								<ListingModActions
									listingId={listing.id}
									listingSlug={listing.slug}
									viewerIsModerator={viewerIsModerator}
								/>
							</div>
						) : null}
					</div>
				</aside>
			</div>

			{related.length > 0 ? (
				<section className="mt-12 border-t border-gray-100 pt-8">
					<h2 className="mb-4 text-lg font-semibold text-gray-900">
						Andere plaatsingen van {listing.authorName}
					</h2>
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
						{related.map((r) => (
							<ListingCard key={r.id} listing={r} />
						))}
					</div>
				</section>
			) : null}

			<ListingContactBar
				listing={listing}
				viewerIsLoggedIn={Boolean(session)}
				viewerId={session?.id ?? null}
			/>
		</article>
	);
}
