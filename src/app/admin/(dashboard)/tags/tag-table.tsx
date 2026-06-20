"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { deleteTag, mergeTags } from "./actions";

type Tag = {
	id: number;
	name: string;
	slug: string;
	usage_count: number;
};

export function TagTable({ tags }: { tags: Tag[] }) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [mergeTarget, setMergeTarget] = useState<number | null>(null);
	const [showConfirmDelete, setShowConfirmDelete] = useState(false);
	const [search, setSearch] = useState("");
	const router = useRouter();

	const filtered = search
		? tags.filter((t) => t.name.toLowerCase().includes(search.toLowerCase()))
		: tags;

	const allFiltered = filtered.length > 0 && filtered.every((t) => selected.has(t.id));

	function toggleAll() {
		if (allFiltered) {
			setSelected(new Set());
		} else {
			setSelected(new Set(filtered.map((t) => t.id)));
		}
	}

	function toggle(id: number) {
		setSelected((prev) => {
			const next = new Set(prev);
			if (next.has(id)) {
				next.delete(id);
			} else {
				next.add(id);
			}
			return next;
		});
	}

	function showMessage(msg: string) {
		setMessage(msg);
		setTimeout(() => setMessage(null), 3000);
	}

	function handleMerge() {
		if (!mergeTarget || selected.size === 0) return;
		const sourceIds = Array.from(selected).filter((id) => id !== mergeTarget);
		if (sourceIds.length === 0) return;

		startTransition(async () => {
			for (const sourceId of sourceIds) {
				const formData = new FormData();
				formData.set("sourceId", String(sourceId));
				formData.set("targetId", String(mergeTarget));
				await mergeTags(formData);
			}
			showMessage(`${sourceIds.length} tags samengevoegd`);
			setSelected(new Set());
			setMergeTarget(null);
			router.refresh();
		});
	}

	function handleBulkDelete() {
		const ids = Array.from(selected);
		startTransition(async () => {
			for (const id of ids) {
				const formData = new FormData();
				formData.set("id", String(id));
				await deleteTag(formData);
			}
			showMessage(`${ids.length} tags verwijderd`);
			setSelected(new Set());
			setShowConfirmDelete(false);
			router.refresh();
		});
	}

	const selectedTags = tags.filter((t) => selected.has(t.id));

	return (
		<>
			{/* Toast */}
			{message && (
				<div className="fixed top-4 right-4 z-50 rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
					{message}
				</div>
			)}

			{/* Search */}
			<div>
				<input
					type="search"
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					placeholder="Filter tags..."
					className="rounded-md border border-gray-300 px-3 py-1.5 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
				<span className="ml-3 text-sm text-gray-500">
					{filtered.length} van {tags.length} tags
				</span>
			</div>

			{/* Table */}
			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead className="bg-gray-50">
						<tr>
							<th className="w-10 px-4 py-3">
								<input
									type="checkbox"
									checked={allFiltered}
									onChange={toggleAll}
									className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
									aria-label="Selecteer alle tags"
								/>
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Slug
							</th>
							<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
								Gebruik
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{filtered.map((t) => (
							<tr
								key={t.id}
								className={`hover:bg-gray-50 ${selected.has(t.id) ? "bg-gray-50" : ""}`}
							>
								<td className="w-10 px-4 py-3">
									<input
										type="checkbox"
										checked={selected.has(t.id)}
										onChange={() => toggle(t.id)}
										className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
										aria-label={`Selecteer ${t.name}`}
									/>
								</td>
								<td className="px-4 py-3 text-sm font-medium text-gray-900">{t.name}</td>
								<td className="px-4 py-3 text-sm text-gray-500">{t.slug}</td>
								<td className="px-4 py-3 text-right text-sm text-gray-500">{t.usage_count}</td>
							</tr>
						))}
						{filtered.length === 0 && (
							<tr>
								<td colSpan={4} className="px-4 py-8 text-center text-sm text-gray-500">
									Geen tags gevonden
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>

			{/* Floating action bar */}
			{selected.size > 0 && (
				<div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
					<div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-xl">
						<span className="text-sm font-medium text-gray-700">{selected.size} geselecteerd</span>
						<div className="h-5 w-px bg-gray-200" />

						{/* Merge */}
						{selected.size >= 2 && (
							<>
								<div className="flex items-center gap-2">
									<label htmlFor="merge-target" className="text-sm text-gray-600">
										Samenvoegen naar:
									</label>
									<select
										id="merge-target"
										value={mergeTarget ?? ""}
										onChange={(e) => setMergeTarget(e.target.value ? Number(e.target.value) : null)}
										className="rounded-md border border-gray-300 px-2 py-1 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
									>
										<option value="">Kies doel...</option>
										{selectedTags.map((t) => (
											<option key={t.id} value={t.id}>
												{t.name} ({t.usage_count}x)
											</option>
										))}
									</select>
									<button
										type="button"
										onClick={handleMerge}
										disabled={isPending || !mergeTarget}
										className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
									>
										Samenvoegen
									</button>
								</div>
								<div className="h-5 w-px bg-gray-200" />
							</>
						)}

						{/* Delete */}
						{showConfirmDelete ? (
							<div className="flex items-center gap-2">
								<span className="text-sm text-red-600">Weet je het zeker?</span>
								<button
									type="button"
									onClick={handleBulkDelete}
									disabled={isPending}
									className="rounded-md bg-red-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-red-700 disabled:opacity-50"
								>
									Ja, verwijder
								</button>
								<button
									type="button"
									onClick={() => setShowConfirmDelete(false)}
									className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
								>
									Annuleer
								</button>
							</div>
						) : (
							<button
								type="button"
								onClick={() => setShowConfirmDelete(true)}
								disabled={isPending}
								className="rounded-md bg-red-50 px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-100 disabled:opacity-50"
							>
								Verwijderen
							</button>
						)}

						<div className="h-5 w-px bg-gray-200" />
						<button
							type="button"
							onClick={() => {
								setSelected(new Set());
								setShowConfirmDelete(false);
								setMergeTarget(null);
							}}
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
