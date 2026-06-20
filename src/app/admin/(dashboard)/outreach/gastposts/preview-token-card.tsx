"use client";

import { SITE_URL } from "@/lib/constants";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";

interface Props {
	id: number;
	articleTitle: string;
	platformName: string;
	editorName: string | null;
	previewToken: string | null;
	previewExpiresAt: number | null;
	previewViewsCount: number;
	previewLastViewedAt: number | null;
}

function previewUrl(token: string): string {
	return `${SITE_URL}/preview/gastpost/${token}`;
}

function formatDateTime(epoch: number | null): string {
	if (!epoch) return "nog niet bekeken";
	return new Date(epoch * 1000).toLocaleString("nl-NL", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});
}

function isExpired(expiresAt: number | null): boolean {
	if (!expiresAt) return false;
	return Date.now() / 1000 > expiresAt;
}

export function PreviewTokenCard({
	id,
	articleTitle,
	platformName,
	editorName,
	previewToken,
	previewExpiresAt,
	previewViewsCount,
	previewLastViewedAt,
}: Props) {
	const router = useRouter();
	const [pending, startTransition] = useTransition();
	const [copied, setCopied] = useState<"url" | "snippet" | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [showSnippet, setShowSnippet] = useState(false);

	const expired = isExpired(previewExpiresAt);
	const url = previewToken ? previewUrl(previewToken) : null;

	async function generate() {
		setError(null);
		const res = await fetch(`/api/admin/outreach/gastpost/${id}/preview-token`, { method: "POST" });
		if (!res.ok) {
			setError(await res.text());
			return;
		}
		startTransition(() => router.refresh());
	}

	async function revoke() {
		if (!confirm("Preview-link intrekken? Daarna is de URL ongeldig.")) return;
		setError(null);
		const res = await fetch(`/api/admin/outreach/gastpost/${id}/preview-token`, {
			method: "DELETE",
		});
		if (!res.ok) {
			setError(await res.text());
			return;
		}
		startTransition(() => router.refresh());
	}

	async function copyText(text: string, kind: "url" | "snippet") {
		try {
			await navigator.clipboard.writeText(text);
			setCopied(kind);
			setTimeout(() => setCopied(null), 2000);
		} catch {
			setError("Kopiëren mislukt — selecteer en kopieer handmatig.");
		}
	}

	const greeting = editorName ? `Beste ${editorName.split(" ")[0]},` : "Hallo,";
	const snippet = url
		? `${greeting}

Hierbij een privé-preview van het artikel "${articleTitle}":
${url}

De link is niet geïndexeerd en niet publiek vindbaar. Laat me weten of de richting werkt — feedback en correcties zijn welkom.

Met vriendelijke groet,
Richard Theuws`
		: "";

	return (
		<div className="rounded-lg border border-gray-200 bg-white p-5">
			<div className="mb-3 flex items-center justify-between">
				<h3 className="font-medium text-gray-900">Preview-link voor {platformName}</h3>
				{url && !expired ? (
					<span className="rounded bg-green-100 px-2 py-0.5 text-xs font-medium text-green-800">
						Actief
					</span>
				) : url && expired ? (
					<span className="rounded bg-red-100 px-2 py-0.5 text-xs font-medium text-red-800">
						Verlopen
					</span>
				) : (
					<span className="rounded bg-gray-100 px-2 py-0.5 text-xs text-gray-600">Geen link</span>
				)}
			</div>

			{!url ? (
				<>
					<p className="mb-3 text-sm text-gray-600">
						Genereer een password-loze preview-link voor de redacteur. De link is 30 dagen geldig en
						niet indexeerbaar.
					</p>
					<button
						type="button"
						onClick={generate}
						disabled={pending}
						className="rounded-md bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
					>
						{pending ? "Bezig…" : "Genereer preview-link"}
					</button>
				</>
			) : (
				<div className="space-y-4">
					<div>
						<label
							htmlFor={`preview-url-${id}`}
							className="mb-1 block text-xs font-medium text-gray-700"
						>
							URL
						</label>
						<div className="flex gap-2">
							<input
								id={`preview-url-${id}`}
								type="text"
								readOnly
								value={url}
								className="flex-1 rounded-md border border-gray-300 bg-gray-50 px-3 py-2 font-mono text-xs text-gray-900"
								onFocus={(e) => e.currentTarget.select()}
							/>
							<button
								type="button"
								onClick={() => copyText(url, "url")}
								className="rounded-md border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50"
							>
								{copied === "url" ? "Gekopieerd!" : "Kopieer URL"}
							</button>
						</div>
					</div>

					<dl className="grid grid-cols-3 gap-4 border-t border-gray-100 pt-3 text-xs">
						<div>
							<dt className="text-gray-500">Bekeken</dt>
							<dd className="font-medium text-gray-900">{previewViewsCount}×</dd>
						</div>
						<div>
							<dt className="text-gray-500">Laatst</dt>
							<dd className="font-medium text-gray-900">{formatDateTime(previewLastViewedAt)}</dd>
						</div>
						<div>
							<dt className="text-gray-500">Verloopt</dt>
							<dd className={`font-medium ${expired ? "text-red-700" : "text-gray-900"}`}>
								{formatDateTime(previewExpiresAt)}
							</dd>
						</div>
					</dl>

					<div className="border-t border-gray-100 pt-3">
						<button
							type="button"
							onClick={() => setShowSnippet((s) => !s)}
							className="text-xs font-medium text-blue-700 hover:text-blue-800"
						>
							{showSnippet ? "Verberg mail-snippet" : "Toon mail-snippet"}
						</button>
						{showSnippet ? (
							<div className="mt-2 space-y-2">
								<textarea
									readOnly
									value={snippet}
									rows={8}
									className="w-full rounded-md border border-gray-300 bg-gray-50 p-2 font-mono text-xs"
								/>
								<button
									type="button"
									onClick={() => copyText(snippet, "snippet")}
									className="rounded-md border border-gray-300 px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
								>
									{copied === "snippet" ? "Gekopieerd!" : "Kopieer snippet"}
								</button>
							</div>
						) : null}
					</div>

					<div className="flex gap-2 border-t border-gray-100 pt-3">
						<button
							type="button"
							onClick={generate}
							disabled={pending}
							className="rounded-md border border-gray-300 px-3 py-2 text-xs font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
						>
							{pending ? "Bezig…" : "Vernieuw token"}
						</button>
						<button
							type="button"
							onClick={revoke}
							disabled={pending}
							className="rounded-md border border-red-300 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
						>
							Intrekken
						</button>
					</div>
				</div>
			)}

			{error ? <p className="mt-3 text-xs text-red-700">{error}</p> : null}
		</div>
	);
}
