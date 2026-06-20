import {
	LISTING_TYPE_LABELS,
	LISTING_TYPE_STYLES,
	type ListingType,
} from "@/lib/classifieds/types";

interface TypeBadgeProps {
	type: ListingType;
	/**
	 * Rendering-variant.
	 *   - `normal` — standaard badge met border
	 *   - `compact` — kleinere padding voor cards
	 *   - `solid` — ingeademde, subtiele variant voor op cream backgrounds
	 *     (geen border, zachte accent-bg, grotere tekst-contrast)
	 */
	variant?: "normal" | "compact" | "solid";
}

/**
 * Visueel badge dat het listing-type aangeeft.
 *
 * 5 types (brief 04 §4.7): aanbod/vraag/samenwerking/overstock/overflow.
 * Zachte pastelkleuren per type uit `LISTING_TYPE_STYLES` — nooit alleen
 * kleur: altijd icon + label zodat kleurenblinde users onderscheid zien.
 *
 * Server-Component-safe (geen state, geen handlers).
 */
export default function TypeBadge({ type, variant = "normal" }: TypeBadgeProps) {
	const label = LISTING_TYPE_LABELS[type];
	const style = LISTING_TYPE_STYLES[type];
	const icon = TYPE_ICONS[type];
	const sizing =
		variant === "compact"
			? "px-2 py-0.5 text-[11px]"
			: variant === "solid"
				? "px-2.5 py-1 text-xs font-semibold"
				: "px-2.5 py-1 text-xs";
	return (
		<span
			className={`inline-flex items-center gap-1 rounded-full border font-medium ${style} ${sizing}`}
			aria-label={`Type: ${label}`}
		>
			<span aria-hidden="true">{icon}</span>
			{label}
		</span>
	);
}

/**
 * Emoji-iconen per type. Bewust geen lucide-icons — emoji rendert overal
 * consistent en geeft meteen een warme herkenningswaarde in een card-grid.
 */
export const TYPE_ICONS: Record<ListingType, string> = {
	aanbod: "📦",
	vraag: "❓",
	samenwerking: "🤝",
	overstock: "📊",
	overflow: "🔄",
};

/**
 * Accent-kleuren per type voor de bovenste balk op `ListingCard`. Bewust
 * iets dieper verzadigd dan de pastel-`LISTING_TYPE_STYLES`, zodat een
 * dunne 3-4px balk toch duidelijk leesbaar is tegen de crème card-bg.
 *
 * Gebruik als `style={{ backgroundColor: TYPE_ACCENT_COLORS[type] }}`.
 */
export const TYPE_ACCENT_COLORS: Record<ListingType, string> = {
	aanbod: "#047857", // emerald-700
	vraag: "#0C7ABF", // brand blue
	samenwerking: "#7C3AED", // violet-600
	overstock: "#B45309", // amber-700
	overflow: "#BE123C", // rose-700
};
