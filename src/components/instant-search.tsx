"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

interface SearchResult {
	businesses: Array<{
		slug: string;
		name: string;
		city: string | null;
		description: string | null;
	}>;
	associations: Array<{
		slug: string;
		name: string;
		location: string | null;
	}>;
	articles: Array<{
		slug: string;
		title: string;
		category: string;
	}>;
}

export default function InstantSearch() {
	const [query, setQuery] = useState("");
	const [results, setResults] = useState<SearchResult | null>(null);
	const [isOpen, setIsOpen] = useState(false);
	const [isLoading, setIsLoading] = useState(false);
	const containerRef = useRef<HTMLDivElement>(null);
	const inputRef = useRef<HTMLInputElement>(null);
	const abortRef = useRef<AbortController | null>(null);
	const router = useRouter();

	const search = useCallback(async (term: string) => {
		if (term.length < 2) {
			setResults(null);
			setIsOpen(false);
			return;
		}

		abortRef.current?.abort();
		const controller = new AbortController();
		abortRef.current = controller;

		setIsLoading(true);
		try {
			const res = await fetch(`/api/search?q=${encodeURIComponent(term)}`, {
				signal: controller.signal,
			});
			if (res.ok) {
				const data = await res.json();
				setResults(data);
				setIsOpen(true);
			}
		} catch {
			// Aborted or network error — ignore
		} finally {
			setIsLoading(false);
		}
	}, []);

	useEffect(() => {
		const timer = setTimeout(() => search(query), 200);
		return () => clearTimeout(timer);
	}, [query, search]);

	// Close dropdown on click outside
	useEffect(() => {
		function handleClick(e: MouseEvent) {
			if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
				setIsOpen(false);
			}
		}
		document.addEventListener("mousedown", handleClick);
		return () => document.removeEventListener("mousedown", handleClick);
	}, []);

	function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (query.trim()) {
			setIsOpen(false);
			router.push(`/bedrijvengids?zoek=${encodeURIComponent(query.trim())}`);
		}
	}

	const hasResults =
		results &&
		(results.businesses.length > 0 ||
			(results.associations?.length ?? 0) > 0 ||
			results.articles.length > 0);
	const noResults = results && !hasResults && query.length >= 2;

	return (
		<div ref={containerRef} className="relative">
			<form onSubmit={handleSubmit}>
				<div className="flex items-center rounded-xl border border-gray-200 bg-white shadow-lg shadow-gray-900/5 transition-shadow focus-within:border-gray-300 focus-within:shadow-xl focus-within:shadow-gray-900/10">
					<div className="pl-4">
						<svg
							aria-hidden="true"
							className="h-5 w-5 text-gray-400"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={2}
							stroke="currentColor"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z"
							/>
						</svg>
					</div>
					<label htmlFor="home-search" className="sr-only">
						Zoeken
					</label>
					<input
						ref={inputRef}
						id="home-search"
						type="search"
						value={query}
						onChange={(e) => setQuery(e.target.value)}
						onFocus={() => {
							if (results && query.length >= 2) setIsOpen(true);
						}}
						placeholder="Zoek bedrijven, diensten of producten..."
						className="min-w-0 flex-1 bg-transparent px-3 py-3.5 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none"
						autoComplete="off"
						autoCorrect="off"
						autoCapitalize="off"
						spellCheck={false}
						role="combobox"
						aria-expanded={isOpen}
						aria-controls="search-results-listbox"
						aria-haspopup="listbox"
						aria-autocomplete="list"
					/>
					{isLoading && (
						<div className="pr-2">
							<div className="h-4 w-4 animate-spin rounded-full border-2 border-gray-200 border-t-gray-600" />
						</div>
					)}
					<button
						type="submit"
						className="m-1.5 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0C7ABF] px-3 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#0A6BA8] sm:px-5"
					>
						Zoeken
					</button>
				</div>
			</form>

			{/* Dropdown results */}
			{isOpen && (hasResults || noResults) && (
				<div
					id="search-results-listbox"
					className="absolute left-0 right-0 z-50 mt-2 overflow-hidden rounded-xl border border-gray-200 bg-white shadow-xl shadow-gray-900/10"
				>
					{hasResults && (
						<>
							{results.businesses.length > 0 && (
								<div className="p-2">
									<p className="px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
										Bedrijven
									</p>
									{results.businesses.map((b) => (
										<Link
											key={b.slug}
											href={`/bedrijvengids/${b.slug}`}
											onClick={() => setIsOpen(false)}
											className="flex min-h-[44px] items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-gray-50"
										>
											<svg
												aria-hidden="true"
												className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
												fill="none"
												viewBox="0 0 24 24"
												strokeWidth={1.5}
												stroke="currentColor"
											>
												<path
													strokeLinecap="round"
													strokeLinejoin="round"
													d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3H21m-3.75 3H21"
												/>
											</svg>
											<div className="min-w-0">
												<p className="text-sm font-medium text-gray-900">{b.name}</p>
												{b.city && <p className="truncate text-xs text-gray-500">{b.city}</p>}
											</div>
										</Link>
									))}
								</div>
							)}
							{(results.associations?.length ?? 0) > 0 && (
								<div className="border-t border-gray-100 p-2">
									<p className="px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
										Ondernemersverenigingen
									</p>
									{results.associations.map((a) => (
										<Link
											key={a.slug}
											href={`/ondernemersverenigingen/${a.slug}`}
											onClick={() => setIsOpen(false)}
											className="flex min-h-[44px] items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-gray-50"
										>
											<svg
												aria-hidden="true"
												className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
												fill="none"
												viewBox="0 0 24 24"
												strokeWidth={1.5}
												stroke="currentColor"
											>
												<path
													strokeLinecap="round"
													strokeLinejoin="round"
													d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.479m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z"
												/>
											</svg>
											<div className="min-w-0">
												<p className="text-sm font-medium text-gray-900">{a.name}</p>
												{a.location && (
													<p className="truncate text-xs text-gray-500">{a.location}</p>
												)}
											</div>
										</Link>
									))}
								</div>
							)}
							{results.articles.length > 0 && (
								<div className="border-t border-gray-100 p-2">
									<p className="px-3 py-1.5 text-xs font-medium uppercase tracking-wide text-gray-400">
										Kennisbank
									</p>
									{results.articles.map((a) => (
										<Link
											key={a.slug}
											href={`/kennisbank/${a.slug}`}
											onClick={() => setIsOpen(false)}
											className="flex min-h-[44px] items-start gap-3 rounded-lg px-3 py-2.5 transition-colors hover:bg-gray-50"
										>
											<svg
												aria-hidden="true"
												className="mt-0.5 h-4 w-4 shrink-0 text-gray-400"
												fill="none"
												viewBox="0 0 24 24"
												strokeWidth={1.5}
												stroke="currentColor"
											>
												<path
													strokeLinecap="round"
													strokeLinejoin="round"
													d="M12 6.042A8.967 8.967 0 006 3.75c-1.052 0-2.062.18-3 .512v14.25A8.987 8.987 0 016 18c2.305 0 4.408.867 6 2.292m0-14.25a8.966 8.966 0 016-2.292c1.052 0 2.062.18 3 .512v14.25A8.987 8.987 0 0018 18a8.967 8.967 0 00-6 2.292m0-14.25v14.25"
												/>
											</svg>
											<p className="text-sm font-medium text-gray-900">{a.title}</p>
										</Link>
									))}
								</div>
							)}
							{/* View all link */}
							<div className="border-t border-gray-100 p-2">
								<Link
									href={`/bedrijvengids?zoek=${encodeURIComponent(query)}`}
									onClick={() => setIsOpen(false)}
									className="flex min-h-[44px] items-center justify-center gap-1 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
								>
									Alle resultaten bekijken
									<svg
										aria-hidden="true"
										className="h-3.5 w-3.5"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={2}
										stroke="currentColor"
									>
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											d="M13.5 4.5L21 12m0 0l-7.5 7.5M21 12H3"
										/>
									</svg>
								</Link>
							</div>
						</>
					)}
					{noResults && (
						<div className="p-6 text-center text-sm text-gray-500">
							Geen resultaten gevonden voor "{query}"
						</div>
					)}
				</div>
			)}
		</div>
	);
}
