"use client";

import type { SearchResponse, SearchResultHit } from "@/lib/community/types";
import Link from "next/link";
import { useCallback, useState } from "react";

interface CommunitySearchProps {
	initialQuery: string;
	initialType: string;
}

export default function CommunitySearch({ initialQuery, initialType }: CommunitySearchProps) {
	const [query, setQuery] = useState(initialQuery);
	const [typeFilter, setTypeFilter] = useState<string>(initialType);
	const [results, setResults] = useState<SearchResultHit[]>([]);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [submitted, setSubmitted] = useState(false);

	const doSearch = useCallback(async () => {
		if (query.trim().length < 2) {
			setError("Typ minstens 2 tekens.");
			return;
		}
		setBusy(true);
		setError(null);
		try {
			const types =
				typeFilter === "thread" ? ["thread"] : typeFilter === "comment" ? ["comment"] : undefined;
			const res = await fetch("/api/community/search", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ q: query.trim(), types }),
			});
			if (!res.ok) {
				setError("Zoeken mislukt. Probeer opnieuw.");
				return;
			}
			const data = (await res.json()) as SearchResponse;
			setResults(data.results);
			setSubmitted(true);
		} catch {
			setError("Er ging iets mis. Controleer je verbinding.");
		} finally {
			setBusy(false);
		}
	}, [query, typeFilter]);

	return (
		<div className="space-y-4">
			<form
				aria-label="Zoeken in de community"
				onSubmit={(e) => {
					e.preventDefault();
					doSearch();
				}}
				className="flex flex-wrap items-end gap-2"
			>
				<label className="min-w-[220px] flex-1">
					<span className="mb-1 block text-xs font-medium text-gray-700">Zoekterm</span>
					<input
						type="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						placeholder="Zoek in threads en reacties"
						className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
					/>
				</label>
				<label>
					<span className="mb-1 block text-xs font-medium text-gray-700">Type</span>
					<select
						value={typeFilter}
						onChange={(e) => setTypeFilter(e.target.value)}
						className="rounded-lg border border-gray-300 px-3 py-2 text-sm"
					>
						<option value="">Alles</option>
						<option value="thread">Threads</option>
						<option value="comment">Reacties</option>
					</select>
				</label>
				<button
					type="submit"
					disabled={busy}
					className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
				>
					{busy ? "Zoeken…" : "Zoek"}
				</button>
			</form>

			{error ? (
				<div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
					{error}
				</div>
			) : null}

			{submitted && results.length === 0 ? (
				<p className="text-sm text-gray-600">
					Geen resultaten voor "{query}". Probeer ruimere termen.
				</p>
			) : null}

			{results.length > 0 ? (
				<ul className="space-y-3" aria-live="polite">
					{results.map((hit) => {
						if (hit.type === "thread") {
							return (
								<li
									key={`t-${hit.thread.id}`}
									className="rounded-lg border border-gray-200 bg-white p-4"
								>
									<Link
										href={`/community/${hit.thread.categorySlug}/${hit.thread.slug}`}
										className="font-semibold text-gray-900 hover:text-[#0C7ABF]"
									>
										{hit.thread.title}
									</Link>
									<div className="mt-1 text-xs text-gray-500">
										In {hit.thread.categoryName} · door {hit.thread.authorName}
									</div>
									<p
										className="mt-2 text-sm text-gray-600"
										dangerouslySetInnerHTML={{ __html: hit.snippet }}
									/>
								</li>
							);
						}
						if (hit.type === "comment") {
							return (
								<li
									key={`c-${hit.comment.id}`}
									className="rounded-lg border border-gray-200 bg-white p-4"
								>
									<Link
										href={`/community/${hit.thread.categorySlug}/${hit.thread.slug}#c-${hit.comment.id}`}
										className="font-semibold text-gray-900 hover:text-[#0C7ABF]"
									>
										Reactie in "{hit.thread.title}"
									</Link>
									<div className="mt-1 text-xs text-gray-500">door {hit.comment.authorName}</div>
									<p
										className="mt-2 text-sm text-gray-600"
										dangerouslySetInnerHTML={{ __html: hit.snippet }}
									/>
								</li>
							);
						}
						return null;
					})}
				</ul>
			) : null}
		</div>
	);
}
