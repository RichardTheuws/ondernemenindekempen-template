"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface Props {
	id: number;
	status: string;
	subject: string;
	body: string;
	toEmail: string;
	responseNotes: string;
	publishedUrl: string;
}

const FINAL_STATUSES = ["sent", "bounced", "responded", "published", "skipped"];

export function DraftEditor({
	id,
	status,
	subject: initialSubject,
	body: initialBody,
	toEmail: initialToEmail,
	responseNotes: initialResponseNotes,
	publishedUrl: initialPublishedUrl,
}: Props) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [subject, setSubject] = useState(initialSubject);
	const [body, setBody] = useState(initialBody);
	const [toEmail, setToEmail] = useState(initialToEmail);
	const [responseNotes, setResponseNotes] = useState(initialResponseNotes);
	const [publishedUrl, setPublishedUrl] = useState(initialPublishedUrl);
	const [dirty, setDirty] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const editable = status === "draft";
	const sent =
		status === "sent" || status === "bounced" || status === "responded" || status === "published";

	async function post(body: Record<string, unknown>) {
		setError(null);
		const res = await fetch(`/api/admin/outreach/draft/${id}`, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body: JSON.stringify(body),
		});
		if (!res.ok) {
			const text = await res.text();
			setError(text || "Onbekende fout");
			return false;
		}
		return true;
	}

	function save() {
		startTransition(async () => {
			const ok = await post({ action: "save", subject, body, toEmail });
			if (ok) {
				setDirty(false);
				router.refresh();
			}
		});
	}

	function approve() {
		startTransition(async () => {
			const ok = await post({ action: "approve", subject, body, toEmail });
			if (ok) {
				setDirty(false);
				router.refresh();
			}
		});
	}

	function skip() {
		if (!confirm("Deze draft markeren als 'overgeslagen'? Hij wordt niet verstuurd.")) return;
		startTransition(async () => {
			const ok = await post({ action: "skip" });
			if (ok) router.refresh();
		});
	}

	function backToDraft() {
		if (!confirm("Terug naar 'concept'? Je kunt dan opnieuw bewerken.")) return;
		startTransition(async () => {
			const ok = await post({ action: "revert-to-draft" });
			if (ok) router.refresh();
		});
	}

	function markResponded() {
		startTransition(async () => {
			const ok = await post({ action: "status", status: "responded", responseNotes, publishedUrl });
			if (ok) router.refresh();
		});
	}

	function markPublished() {
		startTransition(async () => {
			const ok = await post({ action: "status", status: "published", responseNotes, publishedUrl });
			if (ok) router.refresh();
		});
	}

	function markBounced() {
		startTransition(async () => {
			const ok = await post({ action: "status", status: "bounced", responseNotes, publishedUrl });
			if (ok) router.refresh();
		});
	}

	function sendNow() {
		const conf = confirm(
			`Verstuur deze mail NU naar ${toEmail}?\n\nDeze actie is onomkeerbaar — de mail gaat de deur uit via SES.`,
		);
		if (!conf) return;
		setError(null);
		startTransition(async () => {
			const res = await fetch(`/api/admin/outreach/send/${id}`, { method: "POST" });
			if (!res.ok) {
				const text = await res.text();
				setError(text || "Verzendfout");
				router.refresh();
				return;
			}
			router.refresh();
		});
	}

	return (
		<div className="space-y-4">
			{/* Edit-area — alleen bij status=draft */}
			{editable && (
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h2 className="mb-3 text-sm font-semibold text-gray-900">Bewerk</h2>
					<div className="space-y-3">
						<div>
							<label
								htmlFor={`subject-${id}`}
								className="mb-1 block text-xs font-medium text-gray-700"
							>
								Onderwerp
							</label>
							<input
								id={`subject-${id}`}
								type="text"
								value={subject}
								onChange={(e) => {
									setSubject(e.target.value);
									setDirty(true);
								}}
								className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
								disabled={pending}
							/>
						</div>
						<div>
							<label htmlFor={`to-${id}`} className="mb-1 block text-xs font-medium text-gray-700">
								Naar
							</label>
							<input
								id={`to-${id}`}
								type="email"
								value={toEmail}
								onChange={(e) => {
									setToEmail(e.target.value);
									setDirty(true);
								}}
								className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
								disabled={pending}
							/>
						</div>
						<div>
							<label
								htmlFor={`body-${id}`}
								className="mb-1 block text-xs font-medium text-gray-700"
							>
								Mail-tekst
							</label>
							<textarea
								id={`body-${id}`}
								value={body}
								onChange={(e) => {
									setBody(e.target.value);
									setDirty(true);
								}}
								rows={20}
								className="w-full rounded-md border border-gray-200 px-3 py-2 font-mono text-[13px] leading-relaxed focus:border-gray-400 focus:outline-none"
								disabled={pending}
							/>
							<p className="mt-1 text-[11px] text-gray-400">
								Plain text. Geen markdown. Wijzig vrijuit — bij approve wordt deze versie verzonden.
							</p>
						</div>
					</div>
					<div className="mt-4 flex flex-wrap gap-2">
						<button
							type="button"
							onClick={save}
							disabled={pending || !dirty}
							className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							{pending ? "Opslaan…" : "Wijzigingen opslaan"}
						</button>
						<button
							type="button"
							onClick={approve}
							disabled={pending}
							className="rounded-md bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
						>
							{dirty ? "Opslaan + goedkeuren" : "Goedkeuren (klaar voor verzending)"}
						</button>
						<button
							type="button"
							onClick={skip}
							disabled={pending}
							className="rounded-md border border-gray-200 bg-white px-4 py-2 text-sm font-medium text-gray-600 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							Overslaan
						</button>
					</div>
				</div>
			)}

			{/* Approved state — toon klaar-voor-verzending UI */}
			{status === "approved" && (
				<div className="rounded-lg border border-amber-200 bg-amber-50 p-4">
					<h2 className="text-sm font-semibold text-amber-900">Klaar voor verzending</h2>
					<p className="mt-1 text-xs text-amber-800">
						Deze draft is goedgekeurd. Verstuur via de knop hieronder (komt in volgende stap) of
						terug naar concept om nog te bewerken.
					</p>
					<div className="mt-3 flex flex-wrap gap-2">
						<button
							type="button"
							onClick={sendNow}
							disabled={pending}
							className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-50"
						>
							{pending ? "Versturen…" : `Verstuur nu naar ${toEmail}`}
						</button>
						<button
							type="button"
							onClick={backToDraft}
							disabled={pending}
							className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
						>
							Terug naar concept
						</button>
					</div>
				</div>
			)}

			{/* Sent state — toon status-tracking */}
			{sent && (
				<div className="rounded-lg border border-gray-200 bg-white p-4">
					<h2 className="mb-3 text-sm font-semibold text-gray-900">Status bijwerken</h2>
					<div className="space-y-3">
						<div>
							<label
								htmlFor={`notes-${id}`}
								className="mb-1 block text-xs font-medium text-gray-700"
							>
								Response-notes (interne notitie over reactie)
							</label>
							<textarea
								id={`notes-${id}`}
								value={responseNotes}
								onChange={(e) => setResponseNotes(e.target.value)}
								rows={3}
								className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
								disabled={pending}
							/>
						</div>
						<div>
							<label htmlFor={`url-${id}`} className="mb-1 block text-xs font-medium text-gray-700">
								Published URL (als ze ons hebben vermeld)
							</label>
							<input
								id={`url-${id}`}
								type="url"
								value={publishedUrl}
								onChange={(e) => setPublishedUrl(e.target.value)}
								className="w-full rounded-md border border-gray-200 px-3 py-2 text-sm focus:border-gray-400 focus:outline-none"
								disabled={pending}
							/>
						</div>
					</div>
					<div className="mt-4 flex flex-wrap gap-2">
						{status !== "responded" && (
							<button
								type="button"
								onClick={markResponded}
								disabled={pending}
								className="rounded-md bg-purple-600 px-4 py-2 text-sm font-medium text-white hover:bg-purple-700"
							>
								Markeer als gereageerd
							</button>
						)}
						{status !== "published" && (
							<button
								type="button"
								onClick={markPublished}
								disabled={pending}
								className="rounded-md bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
							>
								Markeer als gepubliceerd
							</button>
						)}
						{status !== "bounced" && (
							<button
								type="button"
								onClick={markBounced}
								disabled={pending}
								className="rounded-md border border-red-200 bg-white px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-50"
							>
								Markeer als bounced
							</button>
						)}
					</div>
				</div>
			)}

			{/* Skipped state */}
			{status === "skipped" && (
				<div className="rounded-lg border border-gray-200 bg-gray-50 p-4">
					<p className="text-sm text-gray-600">
						Deze draft is overgeslagen en wordt niet verstuurd.
					</p>
					<button
						type="button"
						onClick={backToDraft}
						disabled={pending}
						className="mt-3 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Terug naar concept
					</button>
				</div>
			)}

			{error && (
				<div className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">
					{error}
				</div>
			)}

			{/* Final-statuses note */}
			{FINAL_STATUSES.includes(status) && status !== "skipped" && (
				<div className="text-xs text-gray-400">
					Verstuurd-status. Bewerken niet meer mogelijk. Alleen status bij te werken.
				</div>
			)}
		</div>
	);
}
