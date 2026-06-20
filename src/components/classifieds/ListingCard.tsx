import PriceCard from "@/components/classifieds/PriceCard";
import TypeBadge, { TYPE_ACCENT_COLORS, TYPE_ICONS } from "@/components/classifieds/TypeBadge";
import PostAuthor from "@/components/community/PostAuthor";
import type { ClassifiedsListingSummary } from "@/lib/classifieds/types";
import Link from "next/link";

interface ListingCardProps {
	listing: ClassifiedsListingSummary;
}

/**
 * Kaart in de V&A-lijst-grid.
 *
 * Herontwerp v1.25: weg met de grote lege 16:10 crème-tile + dominant
 * emoji-fallback. De nieuwe kaart heeft:
 *
 *   - Een dunne type-gekleurde accent-balk bovenaan (2px) die direct het
 *     type van de listing leesbaar maakt zonder visueel zwaar te zijn.
 *   - Een slanke hero-image (3:2 aspect) *alleen* als er een image is.
 *     Geen image → geen lege tile; de kaart valt direct op z'n titel en
 *     auteur-regel. Ritme komt uit typografie + prijs-card, niet uit leegte.
 *   - Type-badge inline naast titel (compact), niet als floating-overlay.
 *   - Excerpt regel (2 lijnen max) voor extra content-dichtheid — was
 *     nergens zichtbaar in v1.24.
 *   - PriceCard in een warme crème-strip onderaan.
 *   - Hover: zachte crème-tint naar #FDF8F3 + shadow-lg + translate-y(-1px).
 *
 * Server-Component-safe: geen handlers, geen state.
 */
export default function ListingCard({ listing }: ListingCardProps) {
	const href = `/vraag-en-aanbod/${listing.slug}`;
	const imageSrc = listing.heroImagePath ? `/api/uploads/${listing.heroImagePath}` : null;
	const accentColor = TYPE_ACCENT_COLORS[listing.type];
	const typeIcon = TYPE_ICONS[listing.type];

	return (
		<Link
			href={href}
			className="group relative flex h-full flex-col overflow-hidden rounded-xl border border-gray-200 bg-white transition-all duration-200 hover:-translate-y-0.5 hover:border-gray-300 hover:bg-[#FDFBF7] hover:shadow-lg"
		>
			{/* Type-gekleurde accent-balk bovenaan. */}
			<span
				aria-hidden="true"
				className="block h-[3px] w-full"
				style={{ backgroundColor: accentColor }}
			/>

			{/* Hero image (alleen als aanwezig). 3:2 aspect, subtile gradient onderin. */}
			{imageSrc ? (
				<div className="relative aspect-[3/2] w-full overflow-hidden bg-[#FDF8F3]">
					{/* eslint-disable-next-line @next/next/no-img-element */}
					<img
						src={imageSrc}
						alt={listing.title}
						className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
						loading="lazy"
					/>
					{/* Subtle gradient-overlay voor tekst-leesbaarheid van badge. */}
					<div
						aria-hidden="true"
						className="absolute inset-x-0 top-0 h-12 bg-gradient-to-b from-black/15 to-transparent"
					/>
					<div className="absolute left-3 top-3">
						<TypeBadge type={listing.type} variant="compact" />
					</div>
				</div>
			) : null}

			<div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
				{/* Header-rij: als er GEEN hero is, toon de type-badge hier (naast titel-regel).
				    Hiermee vermijden we de vroegere amateuristische lege crème-tile. */}
				{!imageSrc ? (
					<div className="flex items-center gap-2">
						<TypeBadge type={listing.type} variant="compact" />
						{listing.categoryName ? (
							<span className="truncate text-xs text-gray-500">· {listing.categoryName}</span>
						) : null}
					</div>
				) : null}

				{/* Titel — bold, warm hover-kleur naar brand blue. */}
				<h3 className="line-clamp-2 text-base font-semibold leading-snug text-gray-900 transition-colors group-hover:text-[#0C7ABF] sm:text-[17px]">
					{!imageSrc ? (
						<span aria-hidden="true" className="mr-1 text-sm opacity-60">
							{typeIcon}
						</span>
					) : null}
					{listing.title}
				</h3>

				{/* Excerpt — 2 lijnen max, extra context. */}
				{listing.excerpt ? (
					<p className="line-clamp-2 text-sm leading-relaxed text-gray-600">{listing.excerpt}</p>
				) : null}

				{/* Auteur-regel: compact (logo + naam + vlag + gemeente + tijd). */}
				<div className="text-xs text-gray-500">
					{/* slug=null om nested <a> binnen outer kaart-link te voorkomen. */}
					<PostAuthor
						name={listing.authorName}
						slug={null}
						logoUrl={listing.authorLogoUrl ?? null}
						city={listing.gemeenteName ?? null}
						country={listing.country}
						createdAt={listing.createdAt}
						size={32}
						compact={false}
					/>
				</div>

				{/* Prijs-blok, gedrukt tegen onderkant. */}
				<div className="mt-auto">
					<PriceCard
						priceCents={listing.priceCents}
						priceVatIncluded={listing.priceVatIncluded}
						validUntil={listing.validUntil}
						variant="compact"
					/>
				</div>

				{/* Footer-rij: metadata + CTA-hint. */}
				<div className="flex items-center justify-between border-t border-gray-100 pt-2.5 text-xs text-gray-500">
					<span>
						{listing.contactCount}{" "}
						{listing.contactCount === 1 ? "contact-verzoek" : "contact-verzoeken"}
					</span>
					<span className="font-medium text-[#0C7ABF] transition-all group-hover:translate-x-0.5">
						Bekijk →
					</span>
				</div>
			</div>
		</Link>
	);
}
