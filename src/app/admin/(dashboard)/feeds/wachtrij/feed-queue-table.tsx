"use client";

import { cleanFeedText } from "@/lib/text-utils";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import {
	approveFeedItem,
	bulkApproveFeedItems,
	bulkRejectFeedItems,
	rejectFeedItem,
} from "./actions";

type FeedQueueItem = {
	id: number;
	title: string;
	description: string | null;
	targetType: string | null;
	externalUrl: string | null;
	eventStartDate: Date | null;
	eventLocation: string | null;
	sourceName: string;
	sourceId: number;
};

export function FeedQueueTable({ items }: { items: FeedQueueItem[] }) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [filterSource, setFilterSource] = useState("");
	const [filterType, setFilterType] = useState("");
	const router = useRouter();

	const sources = [...new Map(items.map((i) => [i.sourceId, i.sourceName])).entries()];

	const filtered = items.filter((item) => {
		if (filterSource && item.sourceId !== Number(filterSource)) return false;
		if (filterType && item.targetType !== filterType) return false;
		return true;
	});

	const allSelected = filtered.length > 0 && filtered.every((i) => selected.has(i.id));

	function toggleAll() {
		if (allSelected) {
			setSelected(new Set());
		} else {
			setSelected(new Set(filtered.map((i) => i.id)));
		}
	}

	function toggle(id: number) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) next.delete(id);
			else next.add(id);
			return next;
		});
	}

	function showMessage(msg: string) {
		setMessage(msg);
		setTimeout(() => setMessage(null), 3000);
	}

	function handleSingleApprove(id: number) {
		startTransition(async () => {
			const result = await approveFeedItem(id);
			if (result.error) {
				showMessage(result.error);
			} else {
				showMessage("Item goedgekeurd");
				router.refresh();
			}
		});
	}

	function handleSingleReject(id: number) {
		startTransition(async () => {
			const result = await rejectFeedItem(id);
			if (result.error) {
				showMessage(result.error);
			} else {
				showMessage("Item afgewezen");
				router.refresh();
			}
		});
	}

	function handleBulkApprove() {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkApproveFeedItems(ids);
			if (result.error) {
				showMessage(result.error);
			} else {
				showMessage(`${result.count} items goedgekeurd`);
				setSelected(new Set());
				router.refresh();
			}
		});
	}

	function handleBulkReject() {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkRejectFeedItems(ids);
			if (result.error) {
				showMessage(result.error);
			} else {
				showMessage(`${result.count} items afgewezen`);
				setSelected(new Set());
				router.refresh();
			}
		});
	}

	return (
		<>
			{message && (
				<div className="fixed top-4 right-4 z-50 rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
					{message}
				</div>
			)}

			<div className="mb-4 flex flex-wrap gap-3">
				<select
					value={filterSource}
					onChange={(e) => setFilterSource(e.target.value)}
					className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				>
					<option value="">Alle bronnen</option>
					{sources.map(([id, name]) => (
						<option key={id} value={id}>
							{name}
						</option>
					))}
				</select>
				<select
					value={filterType}
					onChange={(e) => setFilterType(e.target.value)}
					className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				>
					<option value="">Alle types</option>
					<option value="event">Evenementen</option>
					<option value="news">Nieuws</option>
				</select>
				<span className="self-center text-sm text-gray-500">
					{filtered.length} van {items.length} items
				</span>
			</div>

			<div className="space-y-3">
				{filtered.length > 0 && (
					<label className="flex items-center gap-2 text-sm text-gray-500">
						<input
							type="checkbox"
							checked={allSelected}
							onChange={toggleAll}
							className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
						/>
						Selecteer alle {filtered.length} items
					</label>
				)}

				{filtered.map((item) => (
					<div
						key={item.id}
						className={`rounded-lg border border-gray-200 bg-white p-4 ${selected.has(item.id) ? "ring-1 ring-gray-300" : ""}`}
					>
						<div className="flex items-start gap-3">
							<input
								type="checkbox"
								checked={selected.has(item.id)}
								onChange={() => toggle(item.id)}
								className="mt-1 h-4 w-4 shrink-0 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
							/>
							<div className="min-w-0 flex-1">
								<div className="flex items-center gap-2">
									<h3 className="font-medium text-gray-900">{item.title}</h3>
									<span className="rounded bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600">
										{item.targetType === "event" ? "Evenement" : "Nieuws"}
									</span>
								</div>
								<p className="mt-1 text-sm text-gray-500">Bron: {item.sourceName}</p>
								{item.description && (
									<p className="mt-2 line-clamp-2 text-sm text-gray-600">
										{cleanFeedText(item.description)}
									</p>
								)}
								{item.eventStartDate && (
									<p className="mt-1 text-xs text-gray-400">
										Datum: {new Date(item.eventStartDate).toLocaleDateString("nl-NL")}
										{item.eventLocation && ` | ${item.eventLocation}`}
									</p>
								)}
								{item.externalUrl && (
									<a
										href={item.externalUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="mt-1 inline-block text-xs text-gray-400 underline"
									>
										Origineel bekijken
									</a>
								)}
							</div>
							<div className="flex shrink-0 gap-2">
								<button
									type="button"
									onClick={() => handleSingleApprove(item.id)}
									disabled={isPending}
									className="rounded-md bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-50"
								>
									Goedkeuren
								</button>
								<button
									type="button"
									onClick={() => handleSingleReject(item.id)}
									disabled={isPending}
									className="rounded-md bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
								>
									Afwijzen
								</button>
							</div>
						</div>
					</div>
				))}

				{filtered.length === 0 && (
					<div className="rounded-lg border border-gray-200 bg-white px-6 py-12 text-center">
						<p className="text-sm text-gray-500">Geen items gevonden met deze filters.</p>
					</div>
				)}
			</div>

			{selected.size > 0 && (
				<div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
					<div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-xl">
						<span className="text-sm font-medium text-gray-700">{selected.size} geselecteerd</span>
						<div className="h-5 w-px bg-gray-200" />
						<button
							type="button"
							onClick={handleBulkApprove}
							disabled={isPending}
							className="rounded-md bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-50"
						>
							Alles goedkeuren
						</button>
						<button
							type="button"
							onClick={handleBulkReject}
							disabled={isPending}
							className="rounded-md bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
						>
							Alles afwijzen
						</button>
						<div className="h-5 w-px bg-gray-200" />
						<button
							type="button"
							onClick={() => setSelected(new Set())}
							className="text-sm text-gray-500 hover:text-gray-700"
						>
							Deselecteer
						</button>
					</div>
				</div>
			)}
		</>
	);
}
