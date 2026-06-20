import { db } from "@/lib/db";
import { gemeenten as gemeentenTable } from "@/lib/db/schema";
import type { Gemeente } from "@/lib/gemeenten";
import { eq } from "drizzle-orm";
import Image from "next/image";
import Link from "next/link";

/**
 * Compact gemeente-context block for use on combo-pages and other contexts where we
 * want to surface a small amount of regional context without re-rendering the full
 * /regio/[gemeente] experience.
 *
 * Server Component — geen client-handlers (zie feedback_server_component_handlers.md).
 *
 * Renders:
 * - Mini-illustratie (uit /uploads/gemeenten/{slug}/illustration.webp), conditional
 * - Naam + provincie/land badge
 * - Eerste ~100 woorden uit gemeente.highlights (eerste alinea), met fallback op
 *   gemeente.description als highlights leeg is
 * - Link "Bekijk alle bedrijven in {gem}" → /regio/{slug}
 * - Sterke sectoren als chips (uit gemeente.sectors JSON)
 *
 * Props:
 * - gemeente: Gemeente — basis-velden uit getGemeenteBySlug()
 * - showIllustration: boolean (default true) — ruimte besparen op pagina's met eigen hero
 */

interface GemeenteContextCardProps {
	gemeente: Gemeente;
	showIllustration?: boolean;
}

const WORD_LIMIT = 100;

function truncateWords(text: string, limit: number): string {
	const words = text.trim().split(/\s+/);
	if (words.length <= limit) return text.trim();
	return `${words.slice(0, limit).join(" ").trim()}…`;
}

/**
 * Extract first paragraph from highlights markdown, skipping headings/lists,
 * then truncate to WORD_LIMIT words.
 */
function firstParagraphExcerpt(highlights: string | null): string | null {
	if (!highlights) return null;
	const paragraphs = highlights.split("\n\n");
	for (const p of paragraphs) {
		const trimmed = p.trim();
		if (!trimmed) continue;
		// Skip markdown headings and list-blocks for the excerpt
		if (trimmed.startsWith("#") || trimmed.startsWith("- ")) continue;
		return truncateWords(trimmed, WORD_LIMIT);
	}
	return null;
}

export default function GemeenteContextCard({
	gemeente,
	showIllustration = true,
}: GemeenteContextCardProps) {
	// Pull richer fields (highlights, sectors) directly from the gemeenten table.
	// getGemeenteBySlug only exposes the basic fields, so we read once here.
	const row = db
		.select({
			highlights: gemeentenTable.highlights,
			sectors: gemeentenTable.sectors,
		})
		.from(gemeentenTable)
		.where(eq(gemeentenTable.slug, gemeente.slug))
		.get();

	const excerpt = firstParagraphExcerpt(row?.highlights ?? null) ?? gemeente.description;
	const sectors = (row?.sectors as string[] | null | undefined) ?? [];
	const countryLabel = gemeente.country === "NL" ? "Nederland" : "België";

	return (
		<aside
			className="mb-10 overflow-hidden rounded-lg border border-gray-200 bg-[#FDF8F3]"
			aria-labelledby={`gemeente-context-${gemeente.slug}`}
		>
			<div className="grid gap-6 md:grid-cols-[200px_1fr]">
				{showIllustration && (
					<div className="relative h-40 w-full md:h-full md:min-h-[180px]">
						<Image
							src={`/uploads/gemeenten/${gemeente.slug}/illustration.webp`}
							alt={`Illustratie van ${gemeente.name} in de Kempen`}
							fill
							className="object-cover"
							sizes="(max-width: 768px) 100vw, 200px"
						/>
					</div>
				)}
				<div className="p-6 md:py-6 md:pr-6 md:pl-0">
					<div className="mb-2 flex flex-wrap items-center gap-2">
						<h2
							id={`gemeente-context-${gemeente.slug}`}
							className="text-xl font-semibold text-gray-900"
						>
							Over {gemeente.name}
						</h2>
						<span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
							{gemeente.province}, {countryLabel}
						</span>
					</div>

					{excerpt && <p className="mb-4 text-sm leading-relaxed text-gray-700">{excerpt}</p>}

					{sectors.length > 0 && (
						<div className="mb-4 flex flex-wrap gap-2">
							{sectors.slice(0, 6).map((sector) => (
								<span
									key={sector}
									className="rounded-full bg-white px-3 py-1 text-xs font-medium text-gray-700 ring-1 ring-gray-200"
								>
									{sector}
								</span>
							))}
						</div>
					)}

					<Link
						href={`/regio/${gemeente.slug}`}
						className="inline-flex items-center gap-1 text-sm font-medium text-[#0C7ABF] hover:underline"
					>
						Bekijk alle bedrijven in {gemeente.name}
						<svg
							aria-hidden="true"
							className="h-4 w-4"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={2}
							stroke="currentColor"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M8.25 4.5l7.5 7.5-7.5 7.5" />
						</svg>
					</Link>
				</div>
			</div>
		</aside>
	);
}
