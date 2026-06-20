"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface CitationInput {
	platformName: string;
	platformUrl: string;
	submissionUrl: string;
	submissionMethod: string;
	submittedData: string;
	status: string;
	submittedAt: string;
	acceptedAt: string;
	liveAt: string;
	resultingBacklinkId: string;
	notes: string;
}

interface Props {
	id: number | null;
	initial: CitationInput;
}

const METHOD_OPTIONS = [
	{ value: "form", label: "Formulier op de site" },
	{ value: "email", label: "Per e-mail" },
	{ value: "api", label: "Via API" },
	{ value: "manual", label: "Handmatig" },
];

const STATUS_OPTIONS = [
	{ value: "todo", label: "Te doen" },
	{ value: "submitted", label: "Ingediend (wacht op reactie)" },
	{ value: "accepted", label: "Geaccepteerd (nog niet live)" },
	{ value: "rejected", label: "Afgewezen" },
	{ value: "live", label: "Live (link werkt)" },
	{ value: "dead", label: "Verwijderd / dood" },
];

export function CitationForm({ id, initial }: Props) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [form, setForm] = useState<CitationInput>(initial);
	const [error, setError] = useState<string | null>(null);

	function update<K extends keyof CitationInput>(key: K, value: CitationInput[K]) {
		setForm((prev) => ({ ...prev, [key]: value }));
	}

	async function save() {
		setError(null);
		if (!form.platformName.trim()) {
			setError("Platform-naam is verplicht");
			return;
		}
		startTransition(async () => {
			const res = await fetch(
				id ? `/api/admin/outreach/citation/${id}` : "/api/admin/outreach/citation",
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(form),
				},
			);
			if (!res.ok) {
				setError((await res.text()) || "Onbekende fout");
				return;
			}
			const data = (await res.json()) as { id?: number };
			if (!id && data.id) {
				router.push(`/admin/outreach/citations/${data.id}`);
				return;
			}
			router.refresh();
		});
	}

	async function deleteCitation() {
		if (!id) return;
		if (!confirm("Deze citation-registratie verwijderen?")) return;
		startTransition(async () => {
			const res = await fetch(`/api/admin/outreach/citation/${id}`, { method: "DELETE" });
			if (!res.ok) {
				setError((await res.text()) || "Verwijderen mislukt");
				return;
			}
			router.push("/admin/outreach/citations");
		});
	}

	return (
		<div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
			<h2 className="text-sm font-semibold text-gray-900">
				{id ? `Citation bewerken (#${id})` : "Nieuwe citation"}
			</h2>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label htmlFor="platformName" className="mb-1 block text-xs font-medium text-gray-700">
						Platform-naam <span className="text-red-500">*</span>
					</label>
					<input
						id="platformName"
						type="text"
						value={form.platformName}
						onChange={(e) => update("platformName", e.target.value)}
						placeholder="Drimble, Eerselvoorelkaar, etc."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="status" className="mb-1 block text-xs font-medium text-gray-700">
						Status
					</label>
					<select
						id="status"
						value={form.status}
						onChange={(e) => update("status", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					>
						{STATUS_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</div>

				<div>
					<label htmlFor="platformUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Platform-URL (hoofdpagina)
					</label>
					<input
						id="platformUrl"
						type="url"
						value={form.platformUrl}
						onChange={(e) => update("platformUrl", e.target.value)}
						placeholder="https://drimble.nl"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="submissionUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Submission-URL (formulier of contact-route)
					</label>
					<input
						id="submissionUrl"
						type="url"
						value={form.submissionUrl}
						onChange={(e) => update("submissionUrl", e.target.value)}
						placeholder="https://drimble.nl/toevoegen"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label
						htmlFor="submissionMethod"
						className="mb-1 block text-xs font-medium text-gray-700"
					>
						Submission-methode
					</label>
					<select
						id="submissionMethod"
						value={form.submissionMethod}
						onChange={(e) => update("submissionMethod", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					>
						{METHOD_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</div>
				<div>
					<label
						htmlFor="resultingBacklinkId"
						className="mb-1 block text-xs font-medium text-gray-700"
					>
						Resulterende backlink (ID uit registry, optioneel)
					</label>
					<input
						id="resultingBacklinkId"
						type="number"
						value={form.resultingBacklinkId}
						onChange={(e) => update("resultingBacklinkId", e.target.value)}
						placeholder="bijv. 12"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="submittedAt" className="mb-1 block text-xs font-medium text-gray-700">
						Ingediend op
					</label>
					<input
						id="submittedAt"
						type="date"
						value={form.submittedAt}
						onChange={(e) => update("submittedAt", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="acceptedAt" className="mb-1 block text-xs font-medium text-gray-700">
						Geaccepteerd op
					</label>
					<input
						id="acceptedAt"
						type="date"
						value={form.acceptedAt}
						onChange={(e) => update("acceptedAt", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="liveAt" className="mb-1 block text-xs font-medium text-gray-700">
						Live op
					</label>
					<input
						id="liveAt"
						type="date"
						value={form.liveAt}
						onChange={(e) => update("liveAt", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label htmlFor="submittedData" className="mb-1 block text-xs font-medium text-gray-700">
						Wat is ingevuld bij de submission (NAP-data, beschrijving, etc.)
					</label>
					<textarea
						id="submittedData"
						value={form.submittedData}
						onChange={(e) => update("submittedData", e.target.value)}
						rows={3}
						placeholder="bijv. naam: Ondernemen in de Kempen / categorie: bedrijvengids / beschrijving: ..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div className="sm:col-span-2">
					<label htmlFor="notes" className="mb-1 block text-xs font-medium text-gray-700">
						Notes (context, eigenaardigheden, opvolg-actie)
					</label>
					<textarea
						id="notes"
						value={form.notes}
						onChange={(e) => update("notes", e.target.value)}
						rows={2}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
			</div>

			{error && (
				<div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
					{error}
				</div>
			)}

			<div className="flex flex-wrap gap-2">
				<button
					type="button"
					onClick={save}
					disabled={pending}
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
				>
					{pending ? "Opslaan…" : id ? "Opslaan" : "Aanmaken"}
				</button>
				{id && (
					<button
						type="button"
						onClick={deleteCitation}
						disabled={pending}
						className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
					>
						Verwijderen
					</button>
				)}
			</div>
		</div>
	);
}
