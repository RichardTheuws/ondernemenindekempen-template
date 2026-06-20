import Link from "next/link";

/**
 * Discriminated-union voor de drie rijke-embed-types.
 *
 * Detectie van URLs → embed-type gebeurt server-side bij post-rendering
 * (Sprint 5). Dit component is puur een presentational shell.
 *
 * Stale-fallback: als `title` leeg is (bijv. target verwijderd), renderen we
 * een sobere tombstone-card i.p.v. een lege preview.
 */
type EmbedKind = "article" | "business" | "event";

export interface RichEmbed {
	kind: EmbedKind;
	title: string | null;
	excerpt?: string | null;
	imageUrl?: string | null;
	href: string;
	/** Kind-specifieke meta: leestijd / gemeente / datum. */
	meta?: string | null;
}

interface RichEmbedCardProps {
	embed: RichEmbed;
}

const KIND_ICON: Record<EmbedKind, string> = {
	article: "📘",
	business: "🏢",
	event: "📅",
};

const KIND_LABEL: Record<EmbedKind, string> = {
	article: "Kennisbank",
	business: "Bedrijf",
	event: "Event",
};

export default function RichEmbedCard({ embed }: RichEmbedCardProps) {
	if (!embed.title) {
		return (
			<div className="my-3 rounded-lg border border-gray-200 bg-gray-50 px-4 py-3 text-sm text-gray-500 italic">
				Deze verwijzing is niet meer beschikbaar.
			</div>
		);
	}
	return (
		<Link
			href={embed.href}
			className="my-3 flex items-start gap-3 rounded-lg border border-gray-200 bg-[#FDF8F3] p-3 transition-all hover:border-gray-300 hover:shadow-sm"
		>
			{embed.imageUrl ? (
				// eslint-disable-next-line @next/next/no-img-element
				<img
					src={embed.imageUrl}
					alt=""
					className="h-16 w-16 shrink-0 rounded-md object-cover"
					loading="lazy"
				/>
			) : (
				<div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-md bg-white text-2xl">
					<span aria-hidden="true">{KIND_ICON[embed.kind]}</span>
				</div>
			)}
			<div className="min-w-0 flex-1">
				<div className="text-[11px] font-medium uppercase tracking-wide text-gray-500">
					{KIND_LABEL[embed.kind]}
					{embed.meta ? <span className="ml-1 normal-case opacity-70">· {embed.meta}</span> : null}
				</div>
				<div className="mt-0.5 text-sm font-semibold text-gray-900 line-clamp-1">{embed.title}</div>
				{embed.excerpt ? (
					<div className="mt-1 text-xs text-gray-600 line-clamp-2">{embed.excerpt}</div>
				) : null}
			</div>
		</Link>
	);
}
