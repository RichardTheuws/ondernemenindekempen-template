"use client";

import { type FormEvent, useState } from "react";

interface SearchBarProps {
	placeholder?: string;
	onSearch: (query: string) => void;
	defaultValue?: string;
}

export default function SearchBar({
	placeholder = "Zoek bedrijven, diensten of producten...",
	onSearch,
	defaultValue = "",
}: SearchBarProps) {
	const [query, setQuery] = useState(defaultValue);

	function handleSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		onSearch(query.trim());
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="flex rounded-lg border border-gray-300 bg-white shadow-sm"
		>
			<label htmlFor="search-input" className="sr-only">
				Zoeken
			</label>
			<input
				id="search-input"
				type="text"
				value={query}
				onChange={(e) => setQuery(e.target.value)}
				placeholder={placeholder}
				className="flex-1 rounded-l-lg px-4 py-3 text-sm text-gray-900 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-gray-400 focus:ring-offset-2"
			/>
			<button
				type="submit"
				className="inline-flex items-center gap-2 rounded-r-lg bg-gray-900 px-6 py-3 text-sm font-medium text-white hover:bg-gray-800"
			>
				<svg
					aria-hidden="true"
					className="h-4 w-4"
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
				Zoeken
			</button>
		</form>
	);
}
