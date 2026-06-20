"use client";

import { useActionState } from "react";
import { updateFeedSource } from "./actions";

interface FeedSource {
	id: number;
	name: string;
	url: string;
	feedType: string;
	entityType: string | null;
	entityId: number | null;
	fetchIntervalMinutes: number;
	targetType: string | null;
	filterKeywords: string | null;
}

export function EditFeedForm({ source }: { source: FeedSource }) {
	const updateWithId = updateFeedSource.bind(null, source.id);
	const [state, formAction, pending] = useActionState(updateWithId, {
		success: false,
		error: null,
	});

	return (
		<>
			{state.error && (
				<div className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
					{state.error}
				</div>
			)}

			<form
				action={formAction}
				className="mt-6 space-y-5 rounded-lg border border-gray-200 bg-white p-6"
			>
				<div>
					<label htmlFor="name" className="block text-sm font-medium text-gray-700">
						Naam
					</label>
					<input
						id="name"
						name="name"
						type="text"
						required
						defaultValue={source.name}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div>
					<label htmlFor="url" className="block text-sm font-medium text-gray-700">
						Feed URL
					</label>
					<input
						id="url"
						name="url"
						type="url"
						required
						defaultValue={source.url}
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div>
						<label htmlFor="feedType" className="block text-sm font-medium text-gray-700">
							Feed type
						</label>
						<select
							id="feedType"
							name="feedType"
							required
							defaultValue={source.feedType}
							className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						>
							<option value="rss">RSS</option>
							<option value="atom">Atom</option>
							<option value="ical">iCal</option>
							<option value="scraper">Scraper</option>
						</select>
					</div>

					<div>
						<label htmlFor="fetchInterval" className="block text-sm font-medium text-gray-700">
							Ophaalinterval (min)
						</label>
						<input
							id="fetchInterval"
							name="fetchInterval"
							type="number"
							defaultValue={source.fetchIntervalMinutes}
							min={60}
							className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						/>
					</div>
				</div>

				<div>
					<label htmlFor="targetType" className="block text-sm font-medium text-gray-700">
						Content type
					</label>
					<select
						id="targetType"
						name="targetType"
						defaultValue={source.targetType ?? ""}
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					>
						<option value="">Automatisch detecteren</option>
						<option value="event">Evenementen</option>
						<option value="news">Nieuws</option>
					</select>
					<p className="mt-1 text-xs text-gray-400">
						Forceer type voor alle items van deze bron. Leeg = auto-detectie op basis van
						datumvelden.
					</p>
				</div>

				<div>
					<label htmlFor="filterKeywords" className="block text-sm font-medium text-gray-700">
						Filter keywords (optioneel)
					</label>
					<input
						id="filterKeywords"
						name="filterKeywords"
						type="text"
						defaultValue={source.filterKeywords ?? ""}
						placeholder="keyword1, keyword2, ..."
						className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
					/>
					<p className="mt-1 text-xs text-gray-400">
						Komma-gescheiden. Alleen items met minstens één keyword worden opgenomen.
					</p>
				</div>

				<div className="grid gap-4 sm:grid-cols-2">
					<div>
						<label htmlFor="entityType" className="block text-sm font-medium text-gray-700">
							Koppel aan type (optioneel)
						</label>
						<select
							id="entityType"
							name="entityType"
							defaultValue={source.entityType ?? ""}
							className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						>
							<option value="">Geen koppeling</option>
							<option value="business">Bedrijf</option>
							<option value="association">Vereniging</option>
							<option value="gemeente">Gemeente</option>
						</select>
					</div>

					<div>
						<label htmlFor="entityId" className="block text-sm font-medium text-gray-700">
							Entity ID (optioneel)
						</label>
						<input
							id="entityId"
							name="entityId"
							type="number"
							defaultValue={source.entityId ?? ""}
							className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-900 focus:outline-none focus:ring-1 focus:ring-gray-900"
						/>
					</div>
				</div>

				<div className="flex items-center justify-end gap-3 border-t border-gray-100 pt-5">
					<a href="/admin/feeds" className="text-sm font-medium text-gray-600 hover:text-gray-900">
						Annuleren
					</a>
					<button
						type="submit"
						disabled={pending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						{pending ? "Opslaan..." : "Wijzigingen opslaan"}
					</button>
				</div>
			</form>
		</>
	);
}
