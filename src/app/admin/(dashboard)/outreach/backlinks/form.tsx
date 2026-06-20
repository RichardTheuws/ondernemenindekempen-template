"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface BacklinkInput {
	kind: string;
	campaign: string;
	sourceDraftId: string;
	platformName: string;
	backlinkUrl: string;
	targetUrl: string;
	anchorText: string;
	relAttribute: string;
	placedAt: string;
	status: string;
	performanceNotes: string;
	notes: string;
}

interface Props {
	id: number | null;
	initial: BacklinkInput;
}

const KIND_OPTIONS = [
	{ value: "verenigingen", label: "Verenigingen" },
	{ value: "gastpost", label: "Gastpost" },
	{ value: "citation", label: "Citation / directory" },
	{ value: "press", label: "Pers" },
	{ value: "overig", label: "Overig" },
];

const STATUS_OPTIONS = [
	{ value: "pending", label: "Wachtend (nog niet live)" },
	{ value: "live", label: "Live (link werkt)" },
	{ value: "dead", label: "Verwijderd (404 of weggehaald)" },
	{ value: "lost", label: "Kwijt (link/anker veranderd)" },
];

const REL_OPTIONS = [
	{ value: "dofollow", label: "dofollow" },
	{ value: "nofollow", label: "nofollow" },
	{ value: "unknown", label: "onbekend" },
];

export function BacklinkForm({ id, initial }: Props) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [form, setForm] = useState<BacklinkInput>(initial);
	const [error, setError] = useState<string | null>(null);

	function update<K extends keyof BacklinkInput>(key: K, value: BacklinkInput[K]) {
		setForm((prev) => ({ ...prev, [key]: value }));
	}

	async function save() {
		setError(null);
		if (!form.platformName.trim()) {
			setError("Platform-naam is verplicht");
			return;
		}
		if (!form.backlinkUrl.trim()) {
			setError("Backlink-URL is verplicht");
			return;
		}
		startTransition(async () => {
			const res = await fetch(
				id ? `/api/admin/outreach/backlink/${id}` : "/api/admin/outreach/backlink",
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
				router.push(`/admin/outreach/backlinks/${data.id}`);
				return;
			}
			router.refresh();
		});
	}

	async function deleteBacklink() {
		if (!id) return;
		if (!confirm("Deze backlink-registratie verwijderen? Niet ongedaan te maken.")) return;
		startTransition(async () => {
			const res = await fetch(`/api/admin/outreach/backlink/${id}`, { method: "DELETE" });
			if (!res.ok) {
				setError((await res.text()) || "Verwijderen mislukt");
				return;
			}
			router.push("/admin/outreach/backlinks");
		});
	}

	async function verifyNow() {
		if (!id) return;
		startTransition(async () => {
			const res = await fetch(`/api/admin/outreach/backlink/${id}`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ ...form, _action: "verify-now" }),
			});
			if (!res.ok) {
				setError((await res.text()) || "Verifieer mislukt");
				return;
			}
			router.refresh();
		});
	}

	return (
		<div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
			<h2 className="text-sm font-semibold text-gray-900">
				{id ? `Backlink bewerken (#${id})` : "Nieuwe backlink"}
			</h2>

			<div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
				<div>
					<label htmlFor="kind" className="mb-1 block text-xs font-medium text-gray-700">
						Kanaal
					</label>
					<select
						id="kind"
						value={form.kind}
						onChange={(e) => update("kind", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					>
						{KIND_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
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

				<div className="sm:col-span-2">
					<label htmlFor="platformName" className="mb-1 block text-xs font-medium text-gray-700">
						Platform-naam <span className="text-red-500">*</span>
					</label>
					<input
						id="platformName"
						type="text"
						value={form.platformName}
						onChange={(e) => update("platformName", e.target.value)}
						placeholder="Frankwatching, Drimble, 1Kempen, etc."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label htmlFor="backlinkUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Backlink-URL (waar staat de link?) <span className="text-red-500">*</span>
					</label>
					<input
						id="backlinkUrl"
						type="url"
						value={form.backlinkUrl}
						onChange={(e) => update("backlinkUrl", e.target.value)}
						placeholder="https://www.frankwatching.com/archive/..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="targetUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Target-URL op OIDK (waarheen wordt gelinkt)
					</label>
					<input
						id="targetUrl"
						type="url"
						value={form.targetUrl}
						onChange={(e) => update("targetUrl", e.target.value)}
						placeholder="https://www.ondernemenindekempen.nl/..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="anchorText" className="mb-1 block text-xs font-medium text-gray-700">
						Ankertekst
					</label>
					<input
						id="anchorText"
						type="text"
						value={form.anchorText}
						onChange={(e) => update("anchorText", e.target.value)}
						placeholder="Ondernemen in de Kempen / non-profit bedrijvengids / ..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="relAttribute" className="mb-1 block text-xs font-medium text-gray-700">
						Rel-attribute
					</label>
					<select
						id="relAttribute"
						value={form.relAttribute}
						onChange={(e) => update("relAttribute", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					>
						{REL_OPTIONS.map((o) => (
							<option key={o.value} value={o.value}>
								{o.label}
							</option>
						))}
					</select>
				</div>
				<div>
					<label htmlFor="placedAt" className="mb-1 block text-xs font-medium text-gray-700">
						Plaatsings-datum
					</label>
					<input
						id="placedAt"
						type="date"
						value={form.placedAt}
						onChange={(e) => update("placedAt", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="campaign" className="mb-1 block text-xs font-medium text-gray-700">
						Campagne (optioneel)
					</label>
					<input
						id="campaign"
						type="text"
						value={form.campaign}
						onChange={(e) => update("campaign", e.target.value)}
						placeholder="verenigingen-ai-2026-05 / gastposts-q3-2026 / ..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="sourceDraftId" className="mb-1 block text-xs font-medium text-gray-700">
						Verbonden outreach-draft (optioneel)
					</label>
					<input
						id="sourceDraftId"
						type="number"
						value={form.sourceDraftId}
						onChange={(e) => update("sourceDraftId", e.target.value)}
						placeholder="outreach_drafts.id van bijbehorende mail"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label
						htmlFor="performanceNotes"
						className="mb-1 block text-xs font-medium text-gray-700"
					>
						Performance-notes (clicks, traffic, conversies)
					</label>
					<textarea
						id="performanceNotes"
						value={form.performanceNotes}
						onChange={(e) => update("performanceNotes", e.target.value)}
						rows={2}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div className="sm:col-span-2">
					<label htmlFor="notes" className="mb-1 block text-xs font-medium text-gray-700">
						Notes (context, hoe gevonden, etc.)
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
					<>
						<button
							type="button"
							onClick={verifyNow}
							disabled={pending}
							className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
						>
							Markeer als geverifieerd
						</button>
						<button
							type="button"
							onClick={deleteBacklink}
							disabled={pending}
							className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
						>
							Verwijderen
						</button>
					</>
				)}
			</div>
		</div>
	);
}
