"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkDelete, bulkUpdateStatus } from "./actions";

type Gemeente = {
	id: number;
	name: string;
	province: string;
	country: string;
	dorpen: string[];
	status: string;
};

export function GemeentenTable({ items }: { items: Gemeente[] }) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [showConfirmDelete, setShowConfirmDelete] = useState(false);
	const [search, setSearch] = useState("");
	const router = useRouter();

	const filtered = search
		? items.filter(
				(g) =>
					g.name.toLowerCase().includes(search.toLowerCase()) ||
					g.province.toLowerCase().includes(search.toLowerCase()),
			)
		: items;

	const allSelected = filtered.length > 0 && filtered.every((g) => selected.has(g.id));

	function toggleAll() {
		if (allSelected) {
			setSelected(new Set());
		} else {
			setSelected(new Set(filtered.map((g) => g.id)));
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

	function handleBulkStatus(status: "active" | "archived") {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkUpdateStatus(ids, status);
			if (result.error) {
				setMessage(result.error);
			} else {
				setMessage(
					`${result.count} gemeenten ${status === "active" ? "geactiveerd" : "gearchiveerd"}`,
				);
				setSelected(new Set());
				router.refresh();
			}
			setTimeout(() => setMessage(null), 3000);
		});
	}

	function handleBulkDelete() {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkDelete(ids);
			if (result.error) {
				setMessage(result.error);
			} else {
				setMessage(`${result.count} gemeenten verwijderd`);
				setSelected(new Set());
				router.refresh();
			}
			setShowConfirmDelete(false);
			setTimeout(() => setMessage(null), 3000);
		});
	}

	return (
		<>
			{message && (
				<div className="fixed top-4 right-4 z-50 rounded-md border border-gray-200 bg-white px-4 py-3 text-sm text-gray-900 shadow-lg">
					{message}
				</div>
			)}

			<div className="mb-4">
				<input
					type="text"
					placeholder="Zoek op naam of provincie..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className="w-full max-w-sm rounded-md border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
			</div>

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
									aria-label="Selecteer alle gemeenten"
								/>
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 sm:table-cell">
								Provincie
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 md:table-cell">
								Land
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 md:table-cell">
								Dorpen
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Status
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{filtered.map((g) => (
							<tr
								key={g.id}
								className={`hover:bg-gray-50 ${selected.has(g.id) ? "bg-gray-50" : ""}`}
							>
								<td className="w-10 px-4 py-3">
									<input
										type="checkbox"
										checked={selected.has(g.id)}
										onChange={() => toggle(g.id)}
										className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
										aria-label={`Selecteer ${g.name}`}
									/>
								</td>
								<td className="px-4 py-3 text-sm font-medium text-gray-900">{g.name}</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 sm:table-cell">
									{g.province}
								</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
									{g.country}
								</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
									{Array.isArray(g.dorpen) ? g.dorpen.length : 0}
								</td>
								<td className="px-4 py-3 text-sm">
									<span
										className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
											g.status === "active"
												? "bg-green-50 text-green-700"
												: "bg-gray-100 text-gray-500"
										}`}
									>
										{g.status === "active" ? "Actief" : "Gearchiveerd"}
									</span>
								</td>
							</tr>
						))}
						{filtered.length === 0 && (
							<tr>
								<td colSpan={6} className="px-4 py-8 text-center text-sm text-gray-500">
									Geen gemeenten gevonden
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>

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
