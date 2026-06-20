import { COUNTRY_FLAG_SVG, COUNTRY_LABELS } from "@/lib/community-tokens";

interface CountryFlagProps {
	country: "nl" | "be" | null | undefined;
	/** Visuele grootte — default 14px (past in auteur-regel). */
	size?: number;
	className?: string;
}

/**
 * Twemoji-stijl inline SVG vlag. NL of BE.
 *
 * Bewuste keuze: géén OS-emoji (🇳🇱 / 🇧🇪) omdat rendering tussen
 * Windows/macOS/Android onbetrouwbaar is.
 *
 * Fallback: als `country` null/undefined is, render niks (niet "onbekend"-
 * tonen — per brief 04 §2.2).
 *
 * Server-Component-safe: geen handlers, geen state.
 */
export default function CountryFlag({ country, size = 14, className = "" }: CountryFlagProps) {
	if (country !== "nl" && country !== "be") return null;
	const label = COUNTRY_LABELS[country];
	// dangerouslySetInnerHTML is veilig hier: content is een statische constante
	// uit community-tokens.ts, niet van buitenaf.
	return (
		<span
			title={label}
			aria-label={label}
			role="img"
			className={`inline-flex items-center align-middle ${className}`}
			style={{ width: size + 2, height: size }}
			dangerouslySetInnerHTML={{ __html: COUNTRY_FLAG_SVG[country] }}
		/>
	);
}
