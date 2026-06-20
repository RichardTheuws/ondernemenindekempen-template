import ListingCard from "@/components/classifieds/ListingCard";
import ListingFilters from "@/components/classifieds/ListingFilters";
import Pagination from "@/components/pagination";
import { isClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { toListingSummary } from "@/lib/classifieds/helpers";
import {
	type ClassifiedsListingSummary,
	LISTING_COUNTRIES,
	LISTING_SORT_OPTIONS,
	LISTING_TYPES,
	type ListingCountry,
	type ListingSort,
	type ListingType,
} from "@/lib/classifieds/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Vraag & aanbod",
	description:
		"Gratis rubriek voor Kempische ondernemers. Vraag, aanbod, overstock, overflow en samenwerkingen. Geen commissie, geen transactie-afhandeling — contact gaat direct.",
};

const PAGE_SIZE = 24;

type PageProps = {
	searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function firstParam(value: string | string[] | undefined): string | undefined {
	if (Array.isArray(value)) return value[0];
	return value;
}

export default async function ClassifiedsGridPage({ searchParams }: PageProps) {
	const enabled = await isClassifiedsEnabled();

	if (!enabled) {
		return (
			<section className="mx-auto max-w-3xl py-12">
				<h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Vraag & aanbod</h1>
				<div className="mt-6 rounded-lg border border-amber-200 bg-amber-50 p-6 text-sm text-amber-900">
					<p className="font-semibold">Nog niet beschikbaar</p>
					<p className="mt-2">
						Deze rubriek staat gepland voor een latere release. Wil je vast meedenken? Reageer op{" "}
						<Link href="/roadmap" className="font-medium underline">
							de roadmap
						</Link>{" "}
						of laat weten wat je nodig hebt in de{" "}
						<Link href="/community" className="font-medium underline">
							community
						</Link>
						.
					</p>
				</div>
			</section>
		);
	}

	const params = await searchParams;
	const typeRaw = firstParam(params.type);
	const types = typeRaw
		? typeRaw
				.split(",")
				.map((s) => s.trim())
				.filter((s): s is ListingType => (LISTING_TYPES as readonly string[]).includes(s))
		: [];
	const countryRaw = firstParam(params.country);
	const country = (LISTING_COUNTRIES as readonly string[]).includes(countryRaw ?? "")
		? (countryRaw as ListingCountry)
		: null;
	const gemeente = firstParam(params.gemeente) ?? null;
	const q = firstParam(params.q)?.trim() || null;
	const priceMinRaw = firstParam(params.priceMin);
	const priceMaxRaw = firstParam(params.priceMax);
	const priceMin = priceMinRaw ? Number(priceMinRaw) * 100 : null;
	const priceMax = priceMaxRaw ? Number(priceMaxRaw) * 100 : null;
	const sortRaw = firstParam(params.sort);
	const sort = (LISTING_SORT_OPTIONS as readonly string[]).includes(sortRaw ?? "")
		? (sortRaw as ListingSort)
		: ("newest" as ListingSort);
	const pageRaw = firstParam(params.pagina) ?? firstParam(params.page);
	const page = Math.max(1, Number(pageRaw ?? 1));
	const offset = (page - 1) * PAGE_SIZE;

	const now = Math.floor(Date.now() / 1000);
	const where: string[] = ["l.status = 'published'", "l.deleted_at IS NULL", "l.valid_until > ?"];
	const args: (string | number)[] = [now];

	if (types.length > 0) {
		// overflow-werk DB-normalisatie — API-layer kent `overflow` als canonical.
		const dbTypes = types.map((t) => (t === "overflow" ? "overflow_werk" : t));
		where.push(`l.type IN (${dbTypes.map(() => "?").join(",")})`);
		args.push(...dbTypes);
	}
	if (country) {
		where.push("l.country = ?");
		args.push(country);
	}
	if (gemeente) {
		where.push("l.gemeente_slug = ?");
		args.push(gemeente);
	}
	if (priceMin !== null && Number.isFinite(priceMin)) {
		where.push("l.price_cents >= ?");
		args.push(priceMin);
	}
	if (priceMax !== null && Number.isFinite(priceMax)) {
		where.push("l.price_cents <= ?");
		args.push(priceMax);
	}
	if (q) {
		where.push("(l.title LIKE ? OR l.description LIKE ?)");
		const like = `%${q}%`;
		args.push(like, like);
	}

	let orderBy = "l.created_at DESC";
	switch (sort) {
		case "ending_soon":
			orderBy = "l.valid_until ASC";
			break;
		case "price_asc":
			orderBy = "l.price_cents ASC NULLS LAST";
			break;
		case "price_desc":
			orderBy = "l.price_cents DESC NULLS LAST";
			break;
	}

	type Row = Parameters<typeof toListingSummary>[0];
	const rows = sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE ${where.join(" AND ")}
			  ORDER BY ${orderBy}
			  LIMIT ? OFFSET ?`,
		)
		.all(...args, PAGE_SIZE, offset) as Row[];
	const listings: ClassifiedsListingSummary[] = rows.map(toListingSummary);

	const totalRow = sqlite
		.prepare(
			`SELECT COUNT(*) as n
			   FROM classifieds_listings l
			  WHERE ${where.join(" AND ")}`,
		)
		.get(...args) as { n: number };
	const total = totalRow.n;
	const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

	// Gemeente-facet voor filter dropdown (alleen gemeenten met actieve listings).
	const gemeentenRows = sqlite
		.prepare(
			`SELECT g.slug, g.name, COUNT(l.id) AS n
			   FROM gemeenten g
			   JOIN classifieds_listings l ON l.gemeente_slug = g.slug
			  WHERE l.status='published' AND l.deleted_at IS NULL AND l.valid_until > ?
			  GROUP BY g.slug, g.name
			  ORDER BY n DESC, g.name ASC
			  LIMIT 30`,
		)
		.all(now) as Array<{ slug: string; name: string; n: number }>;
	const gemeenten = gemeentenRows.map((r) => ({
		slug: r.slug,
		name: r.name,
		count: r.n,
	}));

	// Country-breakdown voor results-summary — verdeling NL vs BE over de
	// huidige filter-resultaten (niet global). Handig voor een visueel ritme
	// boven de grid.
	const countryWhere = [...where];
	const countryArgs = [...args];
	const countryRows = sqlite
		.prepare(
			`SELECT l.country, COUNT(*) AS n
			   FROM classifieds_listings l
			  WHERE ${countryWhere.join(" AND ")}
			  GROUP BY l.country`,
		)
		.all(...countryArgs) as Array<{ country: "nl" | "be"; n: number }>;
	const countNL = countryRows.find((r) => r.country === "nl")?.n ?? 0;
	const countBE = countryRows.find((r) => r.country === "be")?.n ?? 0;

	const session = await validateProfileSession();

	return (
		<section
			aria-labelledby="va-title"
			className="mx-auto max-w-7xl px-4 pb-24 pt-8 sm:px-6 lg:px-8"
		>
			{/* Warme header-sectie in crème-accent, aansluitend op community+kennisbank */}
			<header className="mb-8 overflow-hidden rounded-2xl border border-[#E8D5B7]/50 bg-gradient-to-br from-[#FDF8F3] to-[#FAFAF8] p-6 sm:p-8">
				<div className="flex flex-col gap-5 md:flex-row md:items-start md:justify-between">
					<div className="min-w-0 flex-1">
						<h1
							id="va-title"
							className="text-3xl font-bold tracking-tight text-gray-900 sm:text-4xl"
						>
							Vraag & aanbod
						</h1>
						<p className="mt-3 max-w-2xl text-sm leading-relaxed text-gray-700 sm:text-base">
							Gratis rubriek voor Kempische ondernemers. Geen commissie, geen transactie-afhandeling
							— contact gaat direct tussen ondernemers.
						</p>
					</div>
					<Link
						href={
							session ? "/vraag-en-aanbod/nieuw" : "/profiel/login?return=/vraag-en-aanbod/nieuw"
						}
						className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#0A68A3] hover:shadow-md"
					>
						<span aria-hidden="true" className="text-base leading-none">
							+
						</span>
						Nieuwe plaatsing
					</Link>
				</div>
			</header>

			<ListingFilters gemeenten={gemeenten} />

			{/* Results-summary — prominent, maar warm-subtle */}
			<div className="mt-5 flex flex-wrap items-baseline gap-x-3 gap-y-1 text-sm">
				<span className="font-semibold text-gray-900">
					{total} {total === 1 ? "plaatsing" : "plaatsingen"}
				</span>
				{total > 0 && (countNL > 0 || countBE > 0) ? (
					<span className="text-xs text-gray-500">
						· {countNL > 0 ? `${countNL} in NL` : null}
						{countNL > 0 && countBE > 0 ? ", " : null}
						{countBE > 0 ? `${countBE} in BE` : null}
					</span>
				) : null}
			</div>

			{listings.length === 0 ? (
				<div className="mt-6 rounded-2xl border border-[#E8D5B7]/50 bg-[#FDF8F3] p-10 text-center">
					<div aria-hidden="true" className="mb-4 text-4xl opacity-60">
						📋
					</div>
					<h2 className="text-lg font-semibold text-gray-900">Nog niets gevonden</h2>
					<p className="mx-auto mt-2 max-w-md text-sm text-gray-600">
						Pas je filters aan of plaats zelf de eerste in deze combinatie. Ook als je alleen een
						vraag hebt is dit de plek.
					</p>
					{session ? (
						<Link
							href="/vraag-en-aanbod/nieuw"
							className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-[#0A68A3] hover:shadow-md"
						>
							<span aria-hidden="true">+</span>
							Plaats de eerste
						</Link>
					) : (
						<Link
							href="/profiel/login?return=/vraag-en-aanbod/nieuw"
							className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-[#0A68A3] hover:shadow-md"
						>
							Log in om te plaatsen
						</Link>
					)}
				</div>
			) : (
				<div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
					{listings.map((l) => (
						<ListingCard key={l.id} listing={l} />
					))}
				</div>
			)}

			{totalPages > 1 ? (
				<div className="mt-10">
					<Pagination currentPage={page} totalPages={totalPages} basePath="/vraag-en-aanbod" />
				</div>
			) : null}
		</section>
	);
}
