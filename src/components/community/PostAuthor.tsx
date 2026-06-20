import BusinessLogo from "@/components/business-logo";
import CountryFlag from "@/components/community/CountryFlag";
import Link from "next/link";

interface PostAuthorProps {
	name: string;
	slug?: string | null;
	logoUrl?: string | null;
	city?: string | null;
	country?: "nl" | "be" | null;
	createdAt: number;
	/** Logo-grootte in pixels. 40 voor ThreadCard, 64 voor OriginalPost. */
	size?: number;
	/** Compacte variant zonder bio-regel, voor card-lijsten. */
	compact?: boolean;
}

/**
 * Auteur-blok in thread/comment/listing — logo + naam + vlag + gemeente + tijd.
 *
 * Per brief 04 §2.2: vlag na bedrijfsnaam (screen-readers lezen eerst identiteit).
 *
 * Server-Component-safe.
 */
export default function PostAuthor({
	name,
	slug,
	logoUrl,
	city,
	country,
	createdAt,
	size = 40,
	compact = false,
}: PostAuthorProps) {
	const nameEl =
		slug && name !== "Anoniem lid" ? (
			<Link
				href={`/bedrijvengids/${slug}`}
				className="font-medium text-gray-900 hover:text-[#0C7ABF] hover:underline"
			>
				{name}
			</Link>
		) : (
			<span className="font-medium text-gray-900">{name}</span>
		);

	return (
		<div className="flex items-start gap-3">
			<div
				className="shrink-0 overflow-hidden rounded-md border border-gray-100 bg-gray-50"
				style={{ width: size, height: size }}
			>
				<BusinessLogo src={logoUrl ?? null} alt={`${name} logo`} size={size} name={name} />
			</div>
			<div className="min-w-0 flex-1">
				<div className="flex items-center gap-1.5 text-sm">
					{nameEl}
					<CountryFlag country={country} />
				</div>
				{!compact && (
					<div className="mt-0.5 text-xs text-gray-500">
						{city ? <span>{city}</span> : null}
						{city ? <span className="mx-1.5">·</span> : null}
						<time dateTime={new Date(createdAt * 1000).toISOString()}>
							{formatRelative(createdAt)}
						</time>
					</div>
				)}
			</div>
		</div>
	);
}

/**
 * Relative tijds-formatter (nl-NL). Gedrag:
 * - < 1 min → "zojuist"
 * - < 1 uur → "N min geleden"
 * - < 24 uur → "N uur geleden"
 * - < 7 dagen → "N dagen geleden"
 * - anders → "12 mei 2026"
 */
export function formatRelative(unixSeconds: number): string {
	const now = Math.floor(Date.now() / 1000);
	const diff = Math.max(0, now - unixSeconds);
	if (diff < 60) return "zojuist";
	if (diff < 3600) {
		const m = Math.floor(diff / 60);
		return `${m} min geleden`;
	}
	if (diff < 86400) {
		const h = Math.floor(diff / 3600);
		return `${h} uur geleden`;
	}
	if (diff < 7 * 86400) {
		const d = Math.floor(diff / 86400);
		return `${d} ${d === 1 ? "dag" : "dagen"} geleden`;
	}
	const date = new Date(unixSeconds * 1000);
	return date.toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}
