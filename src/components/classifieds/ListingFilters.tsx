"use client";

import CountryFlag from "@/components/community/CountryFlag";
import {
	LISTING_SORT_LABELS,
	LISTING_SORT_OPTIONS,
	LISTING_TYPES,
	LISTING_TYPE_LABELS,
	LISTING_TYPE_STYLES,
	type ListingSort,
	type ListingType,
} from "@/lib/classifieds/types";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

interface ListingFiltersProps {
	/** Beschikbare gemeenten — facet-data voor dropdown. */
	gemeenten: Array<{ slug: string; name: string; count: number }>;
}

/**
 * Client-filter-bar voor V&A-grid.
 *
 * Herontwerp v1.25: warme crème-container (`#FDF8F3`) in plaats van het
 * native-form-control look-and-feel. Filter-elementen zijn nu:
 *
 *   - **Zoekveld** met search-icon links, grotere input, focus-ring in
 *     brand blue.
 *   - **Type-pills** multi-select met subtiele checkmark + type-specifieke
 *     actieve-kleur (groen/blauw/paars/amber/rose) — geen dominante
 *     gray-900 meer.
 *   - **Country toggle** als 3-state segmented-control met Twemoji-vlaggen
 *     (NL / BE / Beide), geen `<select>`.
 *   - **Gemeente + Sort** als gestyled dropdowns met custom chevron via
 *     `appearance-none`, warme border.
 *   - **Prijs-range** twee elegante euro-prefixed inputs met "tot"-label
 *     tussen, rond bordered.
 *   - **Reset** als subtle link rechts in de footer.
 *
 * URL-state: `?type=aanbod,overstock&country=nl&gemeente=bladel&q=steenkracht&sort=newest&priceMin=0&priceMax=50000`.
 *
 * Debounced submit: 400ms na laatste wijziging in searchbar of price-range.
 * Type-checkbox, country-toggle, gemeente en sort triggeren direct.
 */
export default function ListingFilters({ gemeenten }: ListingFiltersProps) {
	const router = useRouter();
	const searchParams = useSearchParams();

	const initialTypes = useMemo(() => {
		const raw = searchParams.get("type");
		if (!raw) return [] as ListingType[];
		return raw
			.split(",")
			.map((s) => s.trim())
			.filter((s): s is ListingType => (LISTING_TYPES as readonly string[]).includes(s));
	}, [searchParams]);

	const [types, setTypes] = useState<ListingType[]>(initialTypes);
	const [country, setCountry] = useState<string>(searchParams.get("country") ?? "");
	const [gemeente, setGemeente] = useState<string>(searchParams.get("gemeente") ?? "");
	const [q, setQ] = useState<string>(searchParams.get("q") ?? "");
	const [priceMin, setPriceMin] = useState<string>(searchParams.get("priceMin") ?? "");
	const [priceMax, setPriceMax] = useState<string>(searchParams.get("priceMax") ?? "");
	const [sort, setSort] = useState<ListingSort>(
		(searchParams.get("sort") as ListingSort) ?? "newest",
	);

	const applyFilters = useCallback(
		(next: {
			types: ListingType[];
			country: string;
			gemeente: string;
			q: string;
			priceMin: string;
			priceMax: string;
			sort: ListingSort;
		}) => {
			const params = new URLSearchParams();
			if (next.types.length > 0) params.set("type", next.types.join(","));
			if (next.country) params.set("country", next.country);
			if (next.gemeente) params.set("gemeente", next.gemeente);
			if (next.q.trim()) params.set("q", next.q.trim());
			if (next.priceMin.trim()) params.set("priceMin", next.priceMin.trim());
			if (next.priceMax.trim()) params.set("priceMax", next.priceMax.trim());
			if (next.sort && next.sort !== "newest") params.set("sort", next.sort);
			const qs = params.toString();
			router.push(qs ? `/vraag-en-aanbod?${qs}` : "/vraag-en-aanbod");
		},
		[router],
	);

	// Debounced push for free-text fields (q + prices).
	const debounceTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const scheduleDebounced = useCallback(() => {
		if (debounceTimer.current) clearTimeout(debounceTimer.current);
		debounceTimer.current = setTimeout(() => {
			applyFilters({ types, country, gemeente, q, priceMin, priceMax, sort });
		}, 400);
	}, [applyFilters, types, country, gemeente, q, priceMin, priceMax, sort]);

	useEffect(() => {
		return () => {
			if (debounceTimer.current) clearTimeout(debounceTimer.current);
		};
	}, []);

	const toggleType = useCallback(
		(t: ListingType) => {
			const next = types.includes(t) ? types.filter((x) => x !== t) : [...types, t];
			setTypes(next);
			applyFilters({ types: next, country, gemeente, q, priceMin, priceMax, sort });
		},
		[types, country, gemeente, q, priceMin, priceMax, sort, applyFilters],
	);

	const setCountryAndApply = useCallback(
		(next: string) => {
			setCountry(next);
			applyFilters({ types, country: next, gemeente, q, priceMin, priceMax, sort });
		},
		[types, gemeente, q, priceMin, priceMax, sort, applyFilters],
	);

	const resetAll = useCallback(() => {
		setTypes([]);
		setCountry("");
		setGemeente("");
		setQ("");
		setPriceMin("");
		setPriceMax("");
		setSort("newest");
		router.push("/vraag-en-aanbod");
	}, [router]);

	const activeCount =
		(types.length > 0 ? 1 : 0) +
		(country ? 1 : 0) +
		(gemeente ? 1 : 0) +
		(q ? 1 : 0) +
		(priceMin ? 1 : 0) +
		(priceMax ? 1 : 0);

	// Type-pill-styling: zachte actieve-state in type-specifieke kleur i.p.v.
	// een dominante gray-900/brand-blue-voor-alles.
	const getTypePillClass = (t: ListingType, active: boolean): string => {
		if (!active) {
			return "border-gray-200 bg-white text-gray-600 hover:border-gray-300 hover:bg-[#FDF8F3]";
		}
		return `${LISTING_TYPE_STYLES[t]} shadow-sm`;
	};

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				applyFilters({ types, country, gemeente, q, priceMin, priceMax, sort });
			}}
			className="space-y-4 rounded-2xl border border-[#E8D5B7]/50 bg-[#FDF8F3] p-4 sm:p-5"
			aria-label="Listing-filters"
		>
			{/* Bovenste rij: zoekveld + sorteer */}
			<div className="flex flex-col gap-3 md:flex-row md:items-center">
				<label className="sr-only" htmlFor="classifieds-q">
					Zoekterm
				</label>
				<div className="relative flex-1">
					<svg
						aria-hidden="true"
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 20 20"
						fill="currentColor"
						className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
					>
						<path
							fillRule="evenodd"
							d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z"
							clipRule="evenodd"
						/>
					</svg>
					<input
						id="classifieds-q"
						type="search"
						placeholder="Zoek in aanbod en vraag..."
						value={q}
						onChange={(e) => {
							setQ(e.target.value);
							scheduleDebounced();
						}}
						className="w-full rounded-full border border-gray-200 bg-white py-2.5 pl-10 pr-4 text-sm placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
					/>
				</div>
				<div className="relative shrink-0">
					<label className="sr-only" htmlFor="classifieds-sort">
						Sorteer
					</label>
					<select
						id="classifieds-sort"
						value={sort}
						onChange={(e) => {
							const next = e.target.value as ListingSort;
							setSort(next);
							applyFilters({ types, country, gemeente, q, priceMin, priceMax, sort: next });
						}}
						className="appearance-none rounded-full border border-gray-200 bg-white py-2.5 pl-4 pr-10 text-sm font-medium text-gray-700 focus:border-[#0C7ABF] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
					>
						{LISTING_SORT_OPTIONS.map((s) => (
							<option key={s} value={s}>
								Sorteren: {LISTING_SORT_LABELS[s]}
							</option>
						))}
					</select>
					<svg
						aria-hidden="true"
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 20 20"
						fill="currentColor"
						className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
					>
						<path
							fillRule="evenodd"
							d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
							clipRule="evenodd"
						/>
					</svg>
				</div>
			</div>

			{/* Type-pills: multi-select in type-specifieke kleuren */}
			<fieldset>
				<legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
					Soort plaatsing
				</legend>
				<div className="flex flex-wrap gap-2">
					{LISTING_TYPES.map((t) => {
						const active = types.includes(t);
						return (
							<label
								key={t}
								className={`inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition-all ${getTypePillClass(t, active)}`}
							>
								<input
									type="checkbox"
									className="sr-only"
									checked={active}
									onChange={() => toggleType(t)}
								/>
								{active ? (
									<svg
										aria-hidden="true"
										xmlns="http://www.w3.org/2000/svg"
										viewBox="0 0 16 16"
										fill="currentColor"
										className="h-3 w-3"
									>
										<path
											fillRule="evenodd"
											d="M13.78 4.22a.75.75 0 010 1.06l-7.25 7.25a.75.75 0 01-1.06 0L2.22 9.28a.75.75 0 011.06-1.06L6 10.94l6.72-6.72a.75.75 0 011.06 0z"
											clipRule="evenodd"
										/>
									</svg>
								) : null}
								{LISTING_TYPE_LABELS[t]}
							</label>
						);
					})}
				</div>
			</fieldset>

			{/* Country toggle + gemeente — op 1 rij op md+, stack op mobiel */}
			<div className="grid gap-3 md:grid-cols-2">
				<fieldset>
					<legend className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
						Land
					</legend>
					<div
						aria-label="Filter per land"
						className="inline-flex rounded-full border border-gray-200 bg-white p-0.5 text-xs font-medium"
					>
						{[
							{ value: "", label: "Beide", flag: null as "nl" | "be" | null },
							{ value: "nl", label: "Nederland", flag: "nl" as const },
							{ value: "be", label: "België", flag: "be" as const },
						].map((opt) => {
							const active = country === opt.value;
							return (
								<button
									key={opt.value || "both"}
									type="button"
									onClick={() => setCountryAndApply(opt.value)}
									className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 transition-colors ${
										active
											? "bg-[#0C7ABF] text-white shadow-sm"
											: "text-gray-600 hover:bg-[#FDF8F3]"
									}`}
									aria-pressed={active}
								>
									{opt.flag ? <CountryFlag country={opt.flag} size={12} /> : null}
									{opt.label}
								</button>
							);
						})}
					</div>
				</fieldset>
				<div>
					<label
						className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-600"
						htmlFor="classifieds-gemeente"
					>
						Gemeente
					</label>
					<div className="relative">
						<select
							id="classifieds-gemeente"
							value={gemeente}
							onChange={(e) => {
								const next = e.target.value;
								setGemeente(next);
								applyFilters({
									types,
									country,
									gemeente: next,
									q,
									priceMin,
									priceMax,
									sort,
								});
							}}
							className="w-full appearance-none rounded-full border border-gray-200 bg-white py-2 pl-4 pr-10 text-sm text-gray-700 focus:border-[#0C7ABF] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
						>
							<option value="">Alle gemeenten</option>
							{gemeenten.map((g) => (
								<option key={g.slug} value={g.slug}>
									{g.name} ({g.count})
								</option>
							))}
						</select>
						<svg
							aria-hidden="true"
							xmlns="http://www.w3.org/2000/svg"
							viewBox="0 0 20 20"
							fill="currentColor"
							className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400"
						>
							<path
								fillRule="evenodd"
								d="M5.23 7.21a.75.75 0 011.06.02L10 11.168l3.71-3.938a.75.75 0 111.08 1.04l-4.25 4.5a.75.75 0 01-1.08 0l-4.25-4.5a.75.75 0 01.02-1.06z"
								clipRule="evenodd"
							/>
						</svg>
					</div>
				</div>
			</div>

			{/* Prijs-range: twee gestylede euro-inputs met 'tot' */}
			<div>
				<div className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-600">
					Prijsrange (€)
				</div>
				<div className="flex items-center gap-2">
					<div className="relative flex-1">
						<span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
							€
						</span>
						<input
							type="number"
							inputMode="numeric"
							min={0}
							step="0.01"
							placeholder="Vanaf"
							aria-label="Prijs vanaf"
							value={priceMin}
							onChange={(e) => {
								setPriceMin(e.target.value);
								scheduleDebounced();
							}}
							className="w-full rounded-full border border-gray-200 bg-white py-2 pl-7 pr-3 text-sm text-gray-900 focus:border-[#0C7ABF] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
						/>
					</div>
					<span className="text-xs text-gray-400">tot</span>
					<div className="relative flex-1">
						<span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-gray-500">
							€
						</span>
						<input
							type="number"
							inputMode="numeric"
							min={0}
							step="0.01"
							placeholder="Tot"
							aria-label="Prijs tot"
							value={priceMax}
							onChange={(e) => {
								setPriceMax(e.target.value);
								scheduleDebounced();
							}}
							className="w-full rounded-full border border-gray-200 bg-white py-2 pl-7 pr-3 text-sm text-gray-900 focus:border-[#0C7ABF] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF]/20"
						/>
					</div>
				</div>
			</div>

			{/* Footer: actieve-filter-count + wissen-link */}
			{activeCount > 0 ? (
				<div className="flex items-center justify-between border-t border-[#E8D5B7]/60 pt-3 text-xs">
					<span className="text-gray-600">
						{activeCount} {activeCount === 1 ? "filter" : "filters"} actief
					</span>
					<button
						type="button"
						onClick={resetAll}
						className="font-medium text-[#0C7ABF] underline-offset-2 hover:underline"
					>
						Wis filters
					</button>
				</div>
			) : null}
		</form>
	);
}
