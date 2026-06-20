import type { TrustLevel } from "@/lib/community/types";

interface TrustBadgeProps {
	level: TrustLevel;
	/** Alleen rendereert als de viewer moderator is. */
	viewerIsModerator: boolean;
}

const LEVEL_LABELS: Record<TrustLevel, string> = {
	0: "Nieuw lid",
	1: "Actief lid",
	2: "Vertrouwd lid",
	3: "Moderator",
};

const LEVEL_STYLES: Record<TrustLevel, string> = {
	0: "bg-gray-100 text-gray-600 border-gray-200",
	1: "bg-sky-50 text-sky-800 border-sky-200",
	2: "bg-emerald-50 text-emerald-800 border-emerald-200",
	3: "bg-violet-50 text-violet-800 border-violet-200",
};

/**
 * Intern trust-level-badge — alleen zichtbaar voor moderators.
 *
 * Per brief 04 §5.6 "Karma-gate" principe: trust-levels zijn intern. Tonen aan
 * niet-moderators breekt de "gamification-anti-pattern"-regel.
 *
 * Toont niks bij level < 2 of als viewer geen mod is.
 */
export default function TrustBadge({ level, viewerIsModerator }: TrustBadgeProps) {
	if (!viewerIsModerator) return null;
	if (level < 2) return null;
	const label = LEVEL_LABELS[level];
	const style = LEVEL_STYLES[level];
	return (
		<span
			className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${style}`}
			title={`Trust-level ${level} — alleen zichtbaar voor moderators`}
			aria-label={`Trust-level ${level}: ${label}`}
		>
			{label}
		</span>
	);
}
