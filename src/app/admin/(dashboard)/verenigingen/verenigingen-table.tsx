"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { bulkDelete, bulkUpdateSection, bulkUpdateStatus } from "./actions";

type Association = {
	id: number;
	name: string;
	slug: string;
	section: string;
	location: string;
	status: string;
};

const sectionLabels: Record<string, string> = {
	koepel: "Koepel",
	"lokaal-nl": "Lokaal (NL)",
	"lokaal-be": "Lokaal (BE)",
	bni: "BNI",
	jong: "Jong ondernemen",
	vrouwen: "Vrouwen",
	service: "Serviceclub",
	regionaal: "Regionaal",
	toerisme: "Toerisme",
	winkeliers: "Winkeliers",
};

const sectionOptions = Object.entries(sectionLabels);

export function VerenigingenTable({ items }: { items: Association[] }) {
	const [selected, setSelected] = useState<Set<number>>(new Set());
	const [isPending, startTransition] = useTransition();
	const [message, setMessage] = useState<string | null>(null);
	const [showConfirmDelete, setShowConfirmDelete] = useState(false);
	const [search, setSearch] = useState("");
	const [filterSection, setFilterSection] = useState("");
	const router = useRouter();

	const filtered = items.filter((a) => {
		if (filterSection && a.section !== filterSection) return false;
		if (search) {
			const q = search.toLowerCase();
			return a.name.toLowerCase().includes(q) || a.location.toLowerCase().includes(q);
		}
		return true;
	});

	const allSelected = filtered.length > 0 && filtered.every((a) => selected.has(a.id));

	function toggleAll() {
		if (allSelected) {
			setSelected(new Set());
		} else {
			setSelected(new Set(filtered.map((a) => a.id)));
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
					`${result.count} verenigingen ${status === "active" ? "geactiveerd" : "gearchiveerd"}`,
				);
				setSelected(new Set());
				router.refresh();
			}
			setTimeout(() => setMessage(null), 3000);
		});
	}

	function handleBulkSection(section: string) {
		const ids = Array.from(selected);
		startTransition(async () => {
			const result = await bulkUpdateSection(ids, section);
			if (result.error) {
				setMessage(result.error);
			} else {
				setMessage(`${result.count} verenigingen verplaatst naar ${sectionLabels[section]}`);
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
				setMessage(`${result.count} verenigingen verwijderd`);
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

			<div className="mb-4 flex flex-wrap gap-3">
				<input
					type="text"
					placeholder="Zoek op naam of locatie..."
					value={search}
					onChange={(e) => setSearch(e.target.value)}
					className="w-full max-w-sm rounded-md border border-gray-300 px-3 py-2 text-sm placeholder:text-gray-400 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
				<select
					value={filterSection}
					onChange={(e) => setFilterSection(e.target.value)}
					className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				>
					<option value="">Alle secties</option>
					{sectionOptions.map(([value, label]) => (
						<option key={value} value={value}>
							{label}
						</option>
					))}
				</select>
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
									aria-label="Selecteer alle verenigingen"
								/>
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Naam
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 sm:table-cell">
								Sectie
							</th>
							<th className="hidden px-4 py-3 text-left text-xs font-medium uppercase text-gray-500 md:table-cell">
								Locatie
							</th>
							<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
								Status
							</th>
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-200">
						{filtered.map((a) => (
							<tr
								key={a.id}
								className={`hover:bg-gray-50 ${selected.has(a.id) ? "bg-gray-50" : ""}`}
							>
								<td className="w-10 px-4 py-3">
									<input
										type="checkbox"
										checked={selected.has(a.id)}
										onChange={() => toggle(a.id)}
										className="h-4 w-4 rounded border-gray-300 text-gray-900 focus:ring-gray-500"
										aria-label={`Selecteer ${a.name}`}
									/>
								</td>
								<td className="px-4 py-3 text-sm font-medium text-gray-900">{a.name}</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 sm:table-cell">
									{sectionLabels[a.section] ?? a.section}
								</td>
								<td className="hidden px-4 py-3 text-sm text-gray-500 md:table-cell">
									{a.location}
								</td>
								<td className="px-4 py-3 text-sm">
									<span
										className={`inline-block rounded-full px-2 py-0.5 text-xs font-medium ${
											a.status === "active"
												? "bg-green-50 text-green-700"
												: "bg-gray-100 text-gray-500"
										}`}
									>
										{a.status === "active" ? "Actief" : "Gearchiveerd"}
									</span>
								</td>
							</tr>
						))}
						{filtered.length === 0 && (
							<tr>
								<td colSpan={5} className="px-4 py-8 text-center text-sm text-gray-500">
									Geen verenigingen gevonden
								</td>
							</tr>
						)}
					</tbody>
				</table>
			</div>

			{selected.size > 0 && (
				<div className="fixed bottom-6 left-1/2 z-40 -translate-x-1/2">
					<div className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-200 bg-white px-4 py-3 shadow-xl">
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
						<select
							onChange={(e) => {
								if (e.target.value) handleBulkSection(e.target.value);
								e.target.value = "";
							}}
							disabled={isPending}
							className="rounded-md border border-gray-300 bg-white px-2 py-1.5 text-sm disabled:opacity-50"
							defaultValue=""
						>
							<option value="" disabled>
								Sectie wijzigen...
							</option>
							{sectionOptions.map(([value, label]) => (
								<option key={value} value={value}>
									{label}
								</option>
							))}
						</select>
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
