import { formatPrice } from "@/lib/classifieds/types";

interface PriceCardProps {
	/** Prijs in centen; `null` / `undefined` → "Op aanvraag". */
	priceCents?: number | null;
	/** True = bedrag is inclusief BTW. */
	priceVatIncluded: boolean;
	/** Unix seconds waarop listing verloopt. */
	validUntil: number;
	/** Layout-variant — `compact` voor cards, `prominent` voor detail-sidebar. */
	variant?: "compact" | "prominent";
}

/**
 * Prijs-blokje voor listing-cards en detail-sidebar.
 *
 * Conform brief 04 §4.15 + §4.18:
 *   - Euro-formatting NL via `formatPrice()` (source-of-truth in
 *     `src/lib/classifieds/types.ts`).
 *   - BTW-indicator "(incl. BTW)" of "(excl. BTW)" achter de prijs.
 *   - `priceCents == null` → "Op aanvraag" (geen BTW-suffix).
 *   - Inline-relatieve "Nog X dagen geldig" met kleurcodering:
 *       * > 7 dagen  → emerald (actief)
 *       * 1-7 dagen  → amber (binnenkort verlopen)
 *       * 0 dagen    → rood (verloopt vandaag)
 *       * < 0        → grijs (verlopen)
 *
 * Server-Component-safe: gebruikt `Math.floor(Date.now()/1000)` op
 * server-render, geen client-state — relative-tijd is best-effort per page
 * refresh (force-dynamic pages hydrateren correct).
 *
 * Styling-update v1.25: warme oker-accent (#D4A574 familie) in plaats van
 * het oude amber/yellow, om aan te sluiten bij het kennisbank+community
 * design-ritme. Geen hard-amber meer; een gedempte oker-crème tint.
 */
export default function PriceCard({
	priceCents,
	priceVatIncluded,
	validUntil,
	variant = "compact",
}: PriceCardProps) {
	const priceText = formatPrice(priceCents);
	const hasPrice = priceCents != null;
	const vatLabel = hasPrice ? (priceVatIncluded ? "incl. BTW" : "excl. BTW") : null;

	const now = Math.floor(Date.now() / 1000);
	const diffDays = Math.floor((validUntil - now) / 86400);
	const expiryInfo = diffDaysToDisplay(diffDays);

	// Warmere oker-crème: #FDF5E8 bg (bijna crème) + #D4A574 rand-accent +
	// #8A5A2B tekst (donker oker). Sluit aan op BRAND 'amber, burnt sienna, cream'.
	const wrapperClass =
		variant === "prominent"
			? "rounded-xl border border-[#E8D5B7] bg-gradient-to-br from-[#FDF5E8] to-[#FDF8F3] p-5 shadow-sm"
			: "rounded-lg border border-[#E8D5B7] bg-[#FDF5E8] px-3 py-2.5";
	const priceClass =
		variant === "prominent"
			? "text-3xl font-bold text-[#8A5A2B] tracking-tight"
			: "text-lg font-bold text-[#8A5A2B]";

	return (
		<div className={wrapperClass} aria-label="Prijs en geldigheid">
			<div className={priceClass}>{priceText}</div>
			{vatLabel ? <div className="mt-0.5 text-xs text-[#8A5A2B]/70">{vatLabel}</div> : null}
			<div
				className={`${variant === "prominent" ? "mt-3 pt-3 border-t border-[#E8D5B7]" : "mt-1.5"} text-xs ${expiryInfo.className}`}
			>
				{expiryInfo.label}
			</div>
		</div>
	);
}

/**
 * Expiry-label + kleur-token afhankelijk van resterende dagen.
 * Teruggegeven als plain object — geen React-node — voor betere testbaarheid.
 */
function diffDaysToDisplay(diffDays: number): { label: string; className: string } {
	if (diffDays < 0) {
		return { label: "Verlopen", className: "text-gray-500" };
	}
	if (diffDays === 0) {
		return { label: "Verloopt vandaag", className: "text-red-700 font-medium" };
	}
	if (diffDays <= 7) {
		return {
			label: `Nog ${diffDays} ${diffDays === 1 ? "dag" : "dagen"} — binnenkort verlopen`,
			className: "text-amber-800",
		};
	}
	return {
		label: `Nog ${diffDays} dagen geldig`,
		className: "text-emerald-700",
	};
}
