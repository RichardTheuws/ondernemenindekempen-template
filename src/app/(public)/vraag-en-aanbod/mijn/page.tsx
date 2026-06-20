import MyListingActions from "@/app/(public)/vraag-en-aanbod/mijn/my-listing-actions";
import PriceCard from "@/components/classifieds/PriceCard";
import TypeBadge from "@/components/classifieds/TypeBadge";
import { isClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { type ListingRow, toListingSummary } from "@/lib/classifieds/helpers";
import {
	type ClassifiedsListingSummary,
	LISTING_STATUS_LABELS,
	type ListingStatus,
} from "@/lib/classifieds/types";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Mijn plaatsingen | Vraag & aanbod",
	robots: { index: false, follow: false },
};

type TabFilter = "actief" | "verlopen" | "concept" | "gesloten";

type PageProps = {
	searchParams: Promise<{ tab?: string }>;
};

const TAB_LABELS: Record<TabFilter, string> = {
	actief: "Actief",
	verlopen: "Verlopen",
	concept: "Concepten",
	gesloten: "Gesloten",
};

export default async function MyListingsPage({ searchParams }: PageProps) {
	const enabled = await isClassifiedsEnabled();
	if (!enabled) {
		return (
			<section className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
				<h1 className="text-2xl font-bold text-gray-900">Mijn plaatsingen</h1>
				<p className="mt-4 text-sm text-gray-700">Rubriek is nog niet beschikbaar.</p>
			</section>
		);
	}
	const session = await validateProfileSession();
	if (!session) {
		redirect("/profiel/login?return=/vraag-en-aanbod/mijn");
	}

	const params = await searchParams;
	const tab = ((): TabFilter => {
		const raw = params.tab;
		if (raw === "verlopen" || raw === "concept" || raw === "gesloten") return raw;
		return "actief";
	})();

	const now = Math.floor(Date.now() / 1000);
	const tabStatus: Record<TabFilter, { statuses: ListingStatus[]; expiredOnly: boolean }> = {
		actief: { statuses: ["published"], expiredOnly: false },
		verlopen: { statuses: ["published", "expired"], expiredOnly: true },
		concept: { statuses: ["draft", "under_review"], expiredOnly: false },
		gesloten: { statuses: ["closed", "hidden"], expiredOnly: false },
	};
	const filter = tabStatus[tab];
	const placeholders = filter.statuses.map(() => "?").join(",");
	const whereClauses = ["l.author_id = ?", "l.deleted_at IS NULL", `l.status IN (${placeholders})`];
	const queryArgs: (string | number)[] = [session.id, ...filter.statuses];
	if (tab === "actief") {
		whereClauses.push("l.valid_until > ?");
		queryArgs.push(now);
	}
	if (tab === "verlopen") {
		whereClauses.push("l.valid_until <= ?");
		queryArgs.push(now);
	}

	const rows = sqlite
		.prepare(
			`SELECT l.*, u.name AS author_name, g.name AS gemeente_name, cat.name AS category_name
			   FROM classifieds_listings l
			   LEFT JOIN profile_users u ON u.id = l.author_id
			   LEFT JOIN gemeenten g ON g.slug = l.gemeente_slug
			   LEFT JOIN categories cat ON cat.id = l.category_id
			  WHERE ${whereClauses.join(" AND ")}
			  ORDER BY l.created_at DESC
			  LIMIT 100`,
		)
		.all(...queryArgs) as ListingRow[];
	const listings: ClassifiedsListingSummary[] = rows.map(toListingSummary);

	// Counts per tab for the tab-bar.
	const counts = sqlite
		.prepare(
			`SELECT status,
			        SUM(CASE WHEN valid_until > ? THEN 1 ELSE 0 END) AS active_count,
			        SUM(CASE WHEN valid_until <= ? THEN 1 ELSE 0 END) AS past_count,
			        COUNT(*) AS total
			   FROM classifieds_listings
			  WHERE author_id = ? AND deleted_at IS NULL
			  GROUP BY status`,
		)
		.all(now, now, session.id) as Array<{
		status: ListingStatus;
		active_count: number;
		past_count: number;
		total: number;
	}>;
	const countsMap = new Map(counts.map((c) => [c.status, c]));
	const counted: Record<TabFilter, number> = {
		actief: countsMap.get("published")?.active_count ?? 0,
		verlopen:
			(countsMap.get("published")?.past_count ?? 0) + (countsMap.get("expired")?.total ?? 0),
		concept: (countsMap.get("draft")?.total ?? 0) + (countsMap.get("under_review")?.total ?? 0),
		gesloten: (countsMap.get("closed")?.total ?? 0) + (countsMap.get("hidden")?.total ?? 0),
	};

	return (
		<section className="mx-auto max-w-5xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
			<header className="mb-6 overflow-hidden rounded-2xl border border-[#E8D5B7]/50 bg-gradient-to-br from-[#FDF8F3] to-[#FAFAF8] p-6 sm:p-7">
				<div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
					<div>
						<h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
							Mijn plaatsingen
						</h1>
						<p className="mt-2 text-sm text-gray-700">
							Beheer je actieve, verlopen en gesloten plaatsingen.
						</p>
					</div>
					<Link
						href="/vraag-en-aanbod/nieuw"
						className="inline-flex shrink-0 items-center gap-2 rounded-full bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition-all hover:-translate-y-0.5 hover:bg-[#0A68A3] hover:shadow-md"
					>
						<span aria-hidden="true">+</span>
						Nieuwe plaatsing
					</Link>
				</div>
			</header>

			{/* Tab-nav als segmented-control met type-gekleurde active-state */}
			<nav className="mb-6 border-b border-gray-200" aria-label="Tabs">
				<div className="flex flex-wrap gap-1">
					{(Object.keys(TAB_LABELS) as TabFilter[]).map((t) => {
						const active = t === tab;
						return (
							<Link
								key={t}
								href={t === "actief" ? "/vraag-en-aanbod/mijn" : `/vraag-en-aanbod/mijn?tab=${t}`}
								className={`relative inline-flex items-center gap-2 rounded-t-lg px-4 py-2.5 text-sm transition-colors ${
									active
										? "bg-[#FDF8F3] font-semibold text-[#0C7ABF]"
										: "text-gray-600 hover:bg-[#FDFBF7] hover:text-gray-900"
								}`}
								aria-current={active ? "page" : undefined}
							>
								<span>{TAB_LABELS[t]}</span>
								<span
									className={`inline-flex min-w-[1.5rem] justify-center rounded-full px-1.5 text-xs ${
										active ? "bg-[#0C7ABF] text-white" : "bg-gray-100 text-gray-600"
									}`}
								>
									{counted[t]}
								</span>
								{active ? (
									<span
										aria-hidden="true"
										className="absolute -bottom-px left-2 right-2 h-0.5 bg-[#0C7ABF]"
									/>
								) : null}
							</Link>
						);
					})}
				</div>
			</nav>

			{listings.length === 0 ? (
				<div className="rounded-2xl border border-[#E8D5B7]/50 bg-[#FDF8F3] p-10 text-center">
					<div aria-hidden="true" className="mb-3 text-4xl opacity-60">
						{tab === "actief" ? "📋" : tab === "verlopen" ? "⏳" : tab === "concept" ? "✏️" : "📁"}
					</div>
					<p className="text-sm text-gray-700">
						{tab === "actief"
							? "Je hebt geen actieve plaatsingen."
							: tab === "verlopen"
								? "Je hebt geen verlopen plaatsingen."
								: tab === "concept"
									? "Je hebt geen concepten."
									: "Je hebt geen gesloten plaatsingen."}
					</p>
					{tab === "actief" ? (
						<Link
							href="/vraag-en-aanbod/nieuw"
							className="mt-4 inline-flex items-center gap-2 rounded-full bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:-translate-y-0.5 hover:bg-[#0A68A3] hover:shadow-md"
						>
							<span aria-hidden="true">+</span>
							Plaats je eerste
						</Link>
					) : null}
				</div>
			) : (
				<ul className="space-y-3">
					{listings.map((l) => (
						<li
							key={l.id}
							className="flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-4 transition-all hover:border-gray-300 hover:bg-[#FDFBF7] hover:shadow-sm sm:flex-row sm:items-start sm:justify-between sm:p-5"
						>
							<div className="min-w-0 flex-1">
								<div className="flex flex-wrap items-center gap-2">
									<TypeBadge type={l.type} variant="compact" />
									<span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
										{LISTING_STATUS_LABELS[l.status]}
									</span>
								</div>
								<Link
									href={`/vraag-en-aanbod/${l.slug}`}
									className="mt-2 block text-base font-semibold text-gray-900 hover:text-[#0C7ABF] sm:text-lg"
								>
									{l.title}
								</Link>
								<div className="mt-1.5 text-xs text-gray-500">
									{l.gemeenteName ? <span>{l.gemeenteName} · </span> : null}
									{l.viewCount} weergaven · {l.contactCount} contact-verzoeken
								</div>
								<div className="mt-3 max-w-xs">
									<PriceCard
										priceCents={l.priceCents}
										priceVatIncluded={l.priceVatIncluded}
										validUntil={l.validUntil}
										variant="compact"
									/>
								</div>
							</div>
							<MyListingActions slug={l.slug} status={l.status} isExpired={l.validUntil <= now} />
						</li>
					))}
				</ul>
			)}
		</section>
	);
}
