"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, useTransition } from "react";

interface GastpostInput {
	platformName: string;
	platformUrl: string;
	editorName: string;
	editorEmail: string;
	submissionUrl: string;
	articleTitle: string;
	articleExcerpt: string;
	articleBody: string;
	targetWordCount: string;
	anchorTextPlanned: string;
	status: string;
	pitchedAt: string;
	acceptedAt: string;
	publishedAt: string;
	publishedUrl: string;
	resultingBacklinkId: string;
	notes: string;
}

interface Props {
	id: number | null;
	initial: GastpostInput;
	revisionsCount: number;
}

const STATUS_OPTIONS = [
	{ value: "idea", label: "Idee" },
	{ value: "drafting", label: "Aan het schrijven" },
	{ value: "ready", label: "Klaar voor pitch" },
	{ value: "pitched", label: "Gepitcht" },
	{ value: "accepted", label: "Geaccepteerd" },
	{ value: "revisions", label: "Revisies gevraagd" },
	{ value: "published", label: "Gepubliceerd" },
	{ value: "rejected", label: "Afgewezen" },
];

export function GastpostForm({ id, initial, revisionsCount }: Props) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [form, setForm] = useState<GastpostInput>(initial);
	const [error, setError] = useState<string | null>(null);
	const [anchorWarning, setAnchorWarning] = useState<string | null>(null);

	function update<K extends keyof GastpostInput>(key: K, value: GastpostInput[K]) {
		setForm((prev) => ({ ...prev, [key]: value }));
	}

	// Anchor-text-duplicate-check: ping endpoint on debounced anchor change.
	useEffect(() => {
		const anchor = form.anchorTextPlanned.trim();
		if (!anchor) {
			setAnchorWarning(null);
			return;
		}
		const timeout = setTimeout(async () => {
			try {
				const url = new URL("/api/admin/outreach/gastpost/anchor-check", window.location.origin);
				url.searchParams.set("anchor", anchor);
				if (id) url.searchParams.set("exclude_id", String(id));
				const res = await fetch(url.toString());
				if (!res.ok) return;
				const data = (await res.json()) as { count: number };
				if (data.count > 0) {
					setAnchorWarning(
						`Let op: ankertekst "${anchor}" is al gebruikt in ${data.count} ${
							data.count === 1 ? "ander gastpost-record" : "andere gastpost-records"
						} (link-diversiteit).`,
					);
				} else {
					setAnchorWarning(null);
				}
			} catch {
				// silent — diagnostiek hoeft niet hard te falen
			}
		}, 400);
		return () => clearTimeout(timeout);
	}, [form.anchorTextPlanned, id]);

	async function save() {
		setError(null);
		if (!form.platformName.trim()) {
			setError("Platform-naam is verplicht");
			return;
		}
		if (!form.articleTitle.trim()) {
			setError("Artikel-titel is verplicht");
			return;
		}
		startTransition(async () => {
			const res = await fetch(
				id ? `/api/admin/outreach/gastpost/${id}` : "/api/admin/outreach/gastpost",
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
				router.push(`/admin/outreach/gastposts/${data.id}`);
				return;
			}
			router.refresh();
		});
	}

	async function deleteGastpost() {
		if (!id) return;
		if (!confirm("Deze gastpost-registratie verwijderen?")) return;
		startTransition(async () => {
			const res = await fetch(`/api/admin/outreach/gastpost/${id}`, { method: "DELETE" });
			if (!res.ok) {
				setError((await res.text()) || "Verwijderen mislukt");
				return;
			}
			router.push("/admin/outreach/gastposts");
		});
	}

	const wordCount = form.articleBody.trim() ? form.articleBody.trim().split(/\s+/).length : 0;

	return (
		<div className="space-y-4 rounded-lg border border-gray-200 bg-white p-5">
			<div className="flex flex-wrap items-center justify-between gap-2">
				<h2 className="text-sm font-semibold text-gray-900">
					{id ? `Gastpost bewerken (#${id})` : "Nieuwe gastpost"}
				</h2>
				{id && (
					<span className="rounded-full bg-gray-50 px-2 py-0.5 text-[11px] font-medium text-gray-600">
						revisies: {revisionsCount}
					</span>
				)}
			</div>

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
						placeholder="Frankwatching, Marketingfacts, Villamedia, ..."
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
						Platform-URL
					</label>
					<input
						id="platformUrl"
						type="url"
						value={form.platformUrl}
						onChange={(e) => update("platformUrl", e.target.value)}
						placeholder="https://www.frankwatching.com"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="submissionUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Submission-URL (auteursinfo / "schrijven voor")
					</label>
					<input
						id="submissionUrl"
						type="url"
						value={form.submissionUrl}
						onChange={(e) => update("submissionUrl", e.target.value)}
						placeholder="https://www.frankwatching.com/schrijven-voor-frankwatching/"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="editorName" className="mb-1 block text-xs font-medium text-gray-700">
						Redactie-contact (naam)
					</label>
					<input
						id="editorName"
						type="text"
						value={form.editorName}
						onChange={(e) => update("editorName", e.target.value)}
						placeholder="bijv. Hoofdredacteur"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="editorEmail" className="mb-1 block text-xs font-medium text-gray-700">
						Redactie-e-mail
					</label>
					<input
						id="editorEmail"
						type="email"
						value={form.editorEmail}
						onChange={(e) => update("editorEmail", e.target.value)}
						placeholder="redactie@platform.nl"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label htmlFor="articleTitle" className="mb-1 block text-xs font-medium text-gray-700">
						Artikel-titel <span className="text-red-500">*</span>
					</label>
					<input
						id="articleTitle"
						type="text"
						value={form.articleTitle}
						onChange={(e) => update("articleTitle", e.target.value)}
						placeholder='Bijv. "Hoe een eenpitter een non-profit bedrijvengids bouwde in 5 weken"'
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label htmlFor="articleExcerpt" className="mb-1 block text-xs font-medium text-gray-700">
						Pitch-zin / excerpt (1-3 zinnen, gebruikt in mail naar redactie)
					</label>
					<textarea
						id="articleExcerpt"
						value={form.articleExcerpt}
						onChange={(e) => update("articleExcerpt", e.target.value)}
						rows={3}
						placeholder="Korte hoekje voor de redactie: wat is het verhaal en waarom past het bij dit platform?"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="targetWordCount" className="mb-1 block text-xs font-medium text-gray-700">
						Doel-woordental
					</label>
					<input
						id="targetWordCount"
						type="number"
						value={form.targetWordCount}
						onChange={(e) => update("targetWordCount", e.target.value)}
						placeholder="bijv. 1600"
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label
						htmlFor="anchorTextPlanned"
						className="mb-1 block text-xs font-medium text-gray-700"
					>
						Geplande ankertekst (link-diversiteit)
					</label>
					<input
						id="anchorTextPlanned"
						type="text"
						value={form.anchorTextPlanned}
						onChange={(e) => update("anchorTextPlanned", e.target.value)}
						placeholder='bijv. "een gratis bedrijvengids voor de Kempen"'
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
					{anchorWarning && <p className="mt-1 text-[11px] text-amber-700">{anchorWarning}</p>}
				</div>

				<div className="sm:col-span-2">
					<div className="mb-1 flex items-center justify-between">
						<label htmlFor="articleBody" className="block text-xs font-medium text-gray-700">
							Artikel-inhoud (plain tekst — markdown-render komt later)
						</label>
						<span className="text-[10px] text-gray-400">{wordCount} woorden</span>
					</div>
					<textarea
						id="articleBody"
						value={form.articleBody}
						onChange={(e) => update("articleBody", e.target.value)}
						rows={30}
						placeholder="Schrijf hier de volledige tekst van het artikel..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 font-mono text-xs focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div>
					<label htmlFor="pitchedAt" className="mb-1 block text-xs font-medium text-gray-700">
						Gepitcht op
					</label>
					<input
						id="pitchedAt"
						type="date"
						value={form.pitchedAt}
						onChange={(e) => update("pitchedAt", e.target.value)}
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
					<label htmlFor="publishedAt" className="mb-1 block text-xs font-medium text-gray-700">
						Gepubliceerd op
					</label>
					<input
						id="publishedAt"
						type="date"
						value={form.publishedAt}
						onChange={(e) => update("publishedAt", e.target.value)}
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>
				<div>
					<label htmlFor="publishedUrl" className="mb-1 block text-xs font-medium text-gray-700">
						Live-URL op het platform
					</label>
					<input
						id="publishedUrl"
						type="url"
						value={form.publishedUrl}
						onChange={(e) => update("publishedUrl", e.target.value)}
						placeholder="https://www.frankwatching.com/archive/..."
						className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
						disabled={pending}
					/>
				</div>

				<div className="sm:col-span-2">
					<label
						htmlFor="resultingBacklinkId"
						className="mb-1 block text-xs font-medium text-gray-700"
					>
						Resulterende backlink (ID uit registry, optioneel — alleen koppelen bij status =
						gepubliceerd)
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

				<div className="sm:col-span-2">
					<label htmlFor="notes" className="mb-1 block text-xs font-medium text-gray-700">
						Notes (context, redactie-reactie, opvolg-actie)
					</label>
					<textarea
						id="notes"
						value={form.notes}
						onChange={(e) => update("notes", e.target.value)}
						rows={3}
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
						onClick={deleteGastpost}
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
