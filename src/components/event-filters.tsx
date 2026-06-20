"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useCallback } from "react";

interface GemeenteOption {
	slug: string;
	name: string;
}

const EVENT_TYPES = [
	{ value: "netwerkborrel", label: "Netwerkborrel" },
	{ value: "workshop", label: "Workshop" },
	{ value: "lezing", label: "Lezing" },
	{ value: "markt", label: "Markt" },
	{ value: "overig", label: "Overig" },
];

const COST_OPTIONS = [
	{ value: "", label: "Alle kosten" },
	{ value: "gratis", label: "Gratis" },
	{ value: "betaald", label: "Betaald" },
];

function EventFiltersInner({ gemeenten }: { gemeenten: GemeenteOption[] }) {
	const router = useRouter();
	const searchParams = useSearchParams();

	const currentGemeente = searchParams.get("gemeente") ?? "";
	const currentType = searchParams.get("type") ?? "";
	const currentKosten = searchParams.get("kosten") ?? "";

	const updateFilter = useCallback(
		(key: string, value: string) => {
			const params = new URLSearchParams(searchParams.toString());
			if (value) {
				params.set(key, value);
			} else {
				params.delete(key);
			}
			params.delete("pagina");
			router.push(`/evenementen?${params.toString()}`);
		},
		[router, searchParams],
	);

	const clearFilters = useCallback(() => {
		// Preserve land and toon params when clearing filters
		const params = new URLSearchParams(searchParams.toString());
		params.delete("gemeente");
		params.delete("type");
		params.delete("kosten");
		params.delete("pagina");
		const qs = params.toString();
		router.push(qs ? `/evenementen?${qs}` : "/evenementen");
	}, [router, searchParams]);

	const hasFilters = currentGemeente || currentType || currentKosten;

	return (
		<div className="rounded-lg border border-gray-200 bg-white p-4">
			<div className="flex flex-wrap items-end gap-3">
				<div className="min-w-[160px] flex-1">
					<label htmlFor="filter-gemeente" className="block text-xs font-medium text-gray-500">
						Gemeente
					</label>
					<select
						id="filter-gemeente"
						value={currentGemeente}
						onChange={(e) => updateFilter("gemeente", e.target.value)}
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					>
						<option value="">Alle gemeenten</option>
						{gemeenten.map((g) => (
							<option key={g.slug} value={g.slug}>
								{g.name}
							</option>
						))}
					</select>
				</div>

				<div className="min-w-[140px] flex-1">
					<label htmlFor="filter-type" className="block text-xs font-medium text-gray-500">
						Type
					</label>
					<select
						id="filter-type"
						value={currentType}
						onChange={(e) => updateFilter("type", e.target.value)}
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					>
						<option value="">Alle types</option>
						{EVENT_TYPES.map((t) => (
							<option key={t.value} value={t.value}>
								{t.label}
							</option>
						))}
					</select>
				</div>

				<div className="min-w-[120px] flex-1">
					<label htmlFor="filter-kosten" className="block text-xs font-medium text-gray-500">
						Kosten
					</label>
					<select
						id="filter-kosten"
						value={currentKosten}
						onChange={(e) => updateFilter("kosten", e.target.value)}
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					>
						{COST_OPTIONS.map((c) => (
							<option key={c.value} value={c.value}>
								{c.label}
							</option>
						))}
					</select>
				</div>

				{hasFilters && (
					<button
						type="button"
						onClick={clearFilters}
						className="rounded-md border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-600 hover:bg-gray-50"
					>
						Wis filters
					</button>
				)}
			</div>

			{/* Active filter chips */}
			{hasFilters && (
				<div className="mt-3 flex flex-wrap gap-2">
					{currentGemeente && (
						<button
							type="button"
							onClick={() => updateFilter("gemeente", "")}
							className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700"
						>
							{gemeenten.find((g) => g.slug === currentGemeente)?.name ?? currentGemeente}
							<svg
								aria-hidden="true"
								className="h-3 w-3"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
							>
								<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
					)}
					{currentType && (
						<button
							type="button"
							onClick={() => updateFilter("type", "")}
							className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700"
						>
							{EVENT_TYPES.find((t) => t.value === currentType)?.label ?? currentType}
							<svg
								aria-hidden="true"
								className="h-3 w-3"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
							>
								<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
					)}
					{currentKosten && (
						<button
							type="button"
							onClick={() => updateFilter("kosten", "")}
							className="inline-flex items-center gap-1 rounded-full bg-gray-100 px-2.5 py-0.5 text-xs font-medium text-gray-700"
						>
							{currentKosten === "gratis" ? "Gratis" : "Betaald"}
							<svg
								aria-hidden="true"
								className="h-3 w-3"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
							>
								<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
							</svg>
						</button>
					)}
				</div>
			)}
		</div>
	);
}

export function EventFilters({ gemeenten }: { gemeenten: GemeenteOption[] }) {
	return (
		<Suspense
			fallback={
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<div className="flex gap-3">
						<div className="h-9 flex-1 animate-pulse rounded-md bg-gray-100" />
						<div className="h-9 flex-1 animate-pulse rounded-md bg-gray-100" />
						<div className="h-9 flex-1 animate-pulse rounded-md bg-gray-100" />
					</div>
				</div>
			}
		>
			<EventFiltersInner gemeenten={gemeenten} />
		</Suspense>
	);
}
