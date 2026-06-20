"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { deleteFeedSource, toggleFeedStatus } from "./actions";

interface FeedSource {
	id: number;
	name: string;
	url: string;
	feedType: string;
	status: string;
	entityType: string | null;
	targetType: string | null;
	lastFetchedAt: Date | null;
	lastError: string | null;
}

const statusColors: Record<string, string> = {
	active: "bg-green-50 text-green-700",
	paused: "bg-yellow-50 text-yellow-700",
	error: "bg-red-50 text-red-700",
};

export function FeedTable({ sources }: { sources: FeedSource[] }) {
	const [pending, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);

	function handleToggle(id: number) {
		startTransition(async () => {
			const result = await toggleFeedStatus(id);
			if (result.error) setError(result.error);
			else setError(null);
		});
	}

	function handleDelete(id: number) {
		if (!confirm("Weet je zeker dat je deze feed wilt verwijderen?")) return;
		startTransition(async () => {
			const result = await deleteFeedSource(id);
			if (result.error) setError(result.error);
			else setError(null);
		});
	}

	return (
		<div className="space-y-3">
			{error && (
				<div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			)}
			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead>
						<tr className="bg-gray-50">
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Type
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Content
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Status
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Laatst opgehaald
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Fout
							</th>
							<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
								Acties
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-100">
						{sources.map((source) => (
							<tr key={source.id} className={`hover:bg-gray-50 ${pending ? "opacity-50" : ""}`}>
								<td className="px-4 py-3">
									<div className="text-sm font-medium text-gray-900">{source.name}</div>
									<div className="max-w-[250px] truncate text-xs text-gray-400">{source.url}</div>
								</td>
								<td className="px-4 py-3 text-sm text-gray-600">{source.feedType.toUpperCase()}</td>
								<td className="px-4 py-3">
									<span className="text-xs text-gray-500">
										{source.targetType === "event"
											? "Evenementen"
											: source.targetType === "news"
												? "Nieuws"
												: "Auto"}
									</span>
								</td>
								<td className="px-4 py-3">
									<span
										className={`rounded px-2 py-0.5 text-xs font-medium ${statusColors[source.status] ?? "bg-gray-100 text-gray-600"}`}
									>
										{source.status}
									</span>
								</td>
								<td className="px-4 py-3 text-sm text-gray-500">
									{source.lastFetchedAt
										? new Date(source.lastFetchedAt).toLocaleString("nl-NL")
										: "Nooit"}
								</td>
								<td className="max-w-[200px] truncate px-4 py-3 text-xs text-red-500">
									{source.lastError ?? "-"}
								</td>
								<td className="px-4 py-3">
									<div className="flex items-center justify-end gap-2">
										<Link
											href={`/admin/feeds/${source.id}/bewerken`}
											className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100"
										>
											Bewerken
										</Link>
										<button
											type="button"
											onClick={() => handleToggle(source.id)}
											disabled={pending}
											className="rounded px-2 py-1 text-xs font-medium text-gray-600 hover:bg-gray-100 disabled:opacity-50"
										>
											{source.status === "active" ? "Pauzeren" : "Activeren"}
										</button>
										<button
											type="button"
											onClick={() => handleDelete(source.id)}
											disabled={pending}
											className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
										>
											Verwijderen
										</button>
									</div>
								</td>
							</tr>
						))}
					</tbody>
				</table>
			</div>
		</div>
	);
}
