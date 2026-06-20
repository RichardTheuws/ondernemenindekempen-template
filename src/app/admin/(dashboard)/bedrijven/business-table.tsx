"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkActivateFiltered, bulkDelete, bulkUpdateStatus } from "./actions";

type Business = {
	id: number;
	name: string;
	city: string | null;
	status: string;
	updatedAt: Date | null;
};

const statusStyles: Record<string, string> = {
	active: "bg-green-100 text-green-800",
	pending: "bg-yellow-100 text-yellow-800",
	archived: "bg-gray-100 text-gray-800",
};

const statusLabels: Record<string, string> = {
	active: "Actief",
	pending: "In afwachting",
	archived: "Gearchiveerd",
};

export function BusinessTable({
	items,
	filterTotal,
	currentFilters,
}: {
	items: Business[];
	filterTotal: number;
	currentFilters: { status: string; search: string; gemeente: string };
}) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [showConfirmDelete, setShowConfirmDelete] = useState(false);
	const [showConfirmAll, setShowConfirmAll] = useState(false);
	const router = useRouter();

	const allSelected = items.length > 0 && selected.size === items.length;
	const showBulkAll =
		currentFilters.status === "pending" &&
		filterTotal > items.length &&
		(currentFilters.gemeente || currentFilters.search);

	function toggleAll() {
		if (allSelected) {
			setSelected(new Set());
		} else {
			setSelected(new Set(items.map((b) => b.id)));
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

	function showToast(msg: string) {
		setMessage(msg);
		setTimeout(() => setMessage(null), 3000);
	}

	function handleBulkStatus(status: "active" | "pending" | "archived") {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkUpdateStatus(ids, status);
			if (result.error) {
				showToast(result.error);
			} else {
				showToast(`${result.count} bedrijven bijgewerkt naar ${statusLabels[status]}`);
				setSelected(new Set());
				router.refresh();
			}
		});
	}

	function handleBulkDelete() {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkDelete(ids);
			if (result.error) {
				showToast(result.error);
			} else {
				showToast(`${result.count} bedrijven verwijderd`);
				setSelected(new Set());
				router.refresh();
			}
			setShowConfirmDelete(false);
		});
	}

	function handleActivateAll() {
		startTransition(async () => {
			const result = await bulkActivateFiltered(currentFilters);
			if (result.error) {
				showToast(result.error);
			} else {
				showToast(`${result.count} bedrijven geactiveerd`);
				setSelected(new Set());
				router.refresh();
			}
			setShowConfirmAll(false);
		});
	}

	return (
		<>
			{/* Toast message */}
			{message && (
				<div className="fixed top-4 right-4 z-50 rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
					{message}
				</div>
			)}

			{/* Bulk activate all filtered */}
			{showBulkAll && (
				<div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 px-4 py-3">
					<span className="text-sm text-green-800">
						<strong>{filterTotal}</strong> bedrijven in huidige filter
					</span>
					{showConfirmAll ? (
						<div className="flex items-center gap-2">
							<span className="text-sm text-green-700">Alle {filterTotal} activeren?</span>
							<button
								type="button"
								onClick={handleActivateAll}
								disabled={isPending}
								className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
							>
								{isPending ? "Bezig..." : "Ja, activeer alle"}
							</button>
							<button
								type="button"
								onClick={() => setShowConfirmAll(false)}
								className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
							>
								Annuleer
							</button>
						</div>
					) : (
						<button
							type="button"
							onClick={() => setShowConfirmAll(true)}
							disabled={isPending}
							className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
						>
							Activeer alle {filterTotal}
						</button>
					)}
				</div>
			)}

			{/* Table */}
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
									aria-label="Selecteer alle bedrijven"
								/>
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 sm:table-cell">
								Plaats
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 md:table-cell">
								Status
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 md:table-cell">
								Bijgewerkt
							</th>
							<th className="px-4 py-3 text-right text-xs font-medium uppercase text-gray-500">
								Actie
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{items.map((b) => (
							<tr
								key={b.id}
								className={`hover:bg-gray-50 ${selected.has(b.id) ? "bg-gray-50" : ""}`}
							>
								<td className="w-10 px-4 py-3">
									<input
										type="checkbox"
										checked={selected.has(b.id)}
										onChange={() => toggle(b.id)}
										className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
										aria-label={`Selecteer ${b.name}`}
									/>
								</td>
								<td className="px-4 py-3 text-sm font-medium text-gray-900">{b.name}</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 sm:table-cell">
									{b.city ?? "-"}
								</td>
								<td className="hidden px-4 py-3 md:table-cell">
									<span
										className={`inline-flex rounded-full px-2 py-0.5 text-xs font-medium ${statusStyles[b.status] ?? "bg-gray-100 text-gray-800"}`}
									>
										{statusLabels[b.status] ?? b.status}
									</span>
								</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
									{b.updatedAt ? new Date(b.updatedAt).toLocaleDateString("nl-NL") : "-"}
								</td>
								<td className="px-4 py-3 text-right">
									<Link
										href={`/admin/bedrijven/${b.id}/bewerken`}
										className="text-sm text-gray-600 hover:text-gray-900"
									>
										Bewerken
									</Link>
								</td>
							</tr>
						))}
						{items.length === 0 && (
							<tr>
								<td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">
									Geen bedrijven gevonden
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
						<button
							type="button"
							onClick={() => handleBulkStatus("active")}
							disabled={isPending}
							className="rounded-md bg-green-50 px-3 py-1.5 text-sm font-medium text-green-700 hover:bg-green-100 disabled:opacity-50"
						>
							Activeren
						</button>
						<button
							type="button"
							onClick={() => handleBulkStatus("archived")}
							disabled={isPending}
							className="rounded-md bg-gray-100 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-200 disabled:opacity-50"
						>
							Archiveren
						</button>
						<div className="h-5 w-px bg-gray-200" />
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
