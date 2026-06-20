"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkDeleteCategories, updateSortOrder } from "./actions";

type Category = {
	id: number;
	name: string;
	slug: string;
	parentId: number | null;
	sortOrder: number;
};

export function CategoryTable({
	parents,
	subcategories,
}: {
	parents: Category[];
	subcategories: Category[];
}) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [showConfirmDelete, setShowConfirmDelete] = useState(false);
	const [editingSortOrder, setEditingSortOrder] = useState<Map<number, number>>(new Map());
	const router = useRouter();

	const allIds = parents.map((p) => p.id);
	const allSelected = parents.length > 0 && allIds.every((id) => selected.has(id));

	function toggleAll() {
		if (allSelected) {
			setSelected(new Set());
		} else {
			setSelected(new Set(allIds));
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

	function showMsg(msg: string) {
		setMessage(msg);
		setTimeout(() => setMessage(null), 3000);
	}

	function handleBulkDelete() {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkDeleteCategories(ids);
			if (result.error) {
				showMsg(result.error);
			} else {
				showMsg(`${result.count} categorieen verwijderd (incl. subcategorieen)`);
				setSelected(new Set());
			}
			setShowConfirmDelete(false);
			router.refresh();
		});
	}

	function handleSaveSortOrder() {
		const updates = Array.from(editingSortOrder.entries()).map(([id, sortOrder]) => ({
			id,
			sortOrder,
		}));
		if (updates.length === 0) return;

		startTransition(async () => {
			const result = await updateSortOrder(updates);
			if (result.error) {
				showMsg(result.error);
			} else {
				showMsg(`Volgorde bijgewerkt voor ${updates.length} categorieen`);
				setEditingSortOrder(new Map());
			}
			router.refresh();
		});
	}

	return (
		<>
			{message && (
				<div className="fixed top-4 right-4 z-50 rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
					{message}
				</div>
			)}

			<div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200">
					<thead className="bg-gray-50">
						<tr>
							<th className="w-10 px-4 py-3">
								<input
									type="checkbox"
									checked={allSelected}
									onChange={toggleAll}
									className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
									aria-label="Selecteer alle categorieen"
								/>
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Slug
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Subcategorieen
							</th>
							<th className="w-24 px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
								Volgorde
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{parents.map((p) => {
							const subs = subcategories.filter((c) => c.parentId === p.id);
							const currentSort = editingSortOrder.get(p.id) ?? p.sortOrder;
							return (
								<tr
									key={p.id}
									className={`hover:bg-gray-50 ${selected.has(p.id) ? "bg-gray-50" : ""}`}
								>
									<td className="w-10 px-4 py-3">
										<input
											type="checkbox"
											checked={selected.has(p.id)}
											onChange={() => toggle(p.id)}
											className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
											aria-label={`Selecteer ${p.name}`}
										/>
									</td>
									<td className="px-4 py-3 text-sm font-medium text-gray-900">{p.name}</td>
									<td className="px-4 py-3 text-sm text-gray-500">{p.slug}</td>
									<td className="px-4 py-3 text-sm text-gray-500">
										{subs.length > 0 ? subs.map((s) => s.name).join(", ") : "-"}
									</td>
									<td className="w-24 px-4 py-3 text-right">
										<input
											type="number"
											value={currentSort}
											onChange={(e) => {
												const val = Number.parseInt(e.target.value, 10);
												setEditingSortOrder((prev) => {
													const next = new Map(prev);
													next.set(p.id, Number.isNaN(val) ? 0 : val);
													return next;
												});
											}}
											className="w-16 rounded border border-gray-300 px-2 py-1 text-right text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
										/>
									</td>
								</tr>
							);
						})}
					</tbody>
				</table>
			</div>

			{/* Sort order save button */}
			{editingSortOrder.size > 0 && (
				<div className="flex justify-end">
					<button
						type="button"
						onClick={handleSaveSortOrder}
						disabled={isPending}
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
					>
						Volgorde opslaan ({editingSortOrder.size})
					</button>
				</div>
			)}

			{/* Floating action bar */}
			{selected.size > 0 && (
				<div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
					<div className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-xl">
						<span className="text-sm font-medium text-gray-700">{selected.size} geselecteerd</span>
						<div className="h-5 w-px bg-gray-200" />
						{showConfirmDelete ? (
							<div className="flex items-center gap-2">
								<span className="text-sm text-red-600">
									Verwijdert ook subcategorieen. Weet je het zeker?
								</span>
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
