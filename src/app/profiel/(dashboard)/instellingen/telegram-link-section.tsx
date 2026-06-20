"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

type Status = "idle" | "generating" | "unlinking" | "error";

interface Props {
	linked: boolean;
	telegramUsername: string | null;
}

export function TelegramLinkSection({ linked, telegramUsername }: Props) {
	const router = useRouter();
	const [status, setStatus] = useState<Status>("idle");
	const [error, setError] = useState<string | null>(null);

	async function handleLink() {
		setStatus("generating");
		setError(null);
		try {
			const res = await fetch("/api/profiel/telegram/generate-link", {
				method: "POST",
				headers: { "content-type": "application/json" },
			});
			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error ?? "Aanmaken van koppellink mislukt");
			}
			// Open Telegram in een nieuw tabblad. Bot handelt /start link_XXX af
			// en zet de koppeling door; refresh bij terugkeer toont de status.
			window.open(data.url, "_blank", "noopener,noreferrer");
			setStatus("idle");
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Onbekende fout");
			setStatus("error");
		}
	}

	async function handleUnlink() {
		if (!window.confirm("Weet je zeker dat je de Telegram-koppeling wilt verwijderen?")) {
			return;
		}
		setStatus("unlinking");
		setError(null);
		try {
			const res = await fetch("/api/profiel/telegram/unlink", { method: "DELETE" });
			const data = await res.json();
			if (!res.ok) {
				throw new Error(data.error ?? "Ontkoppelen mislukt");
			}
			setStatus("idle");
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Onbekende fout");
			setStatus("error");
		}
	}

	return (
		<div>
			<h2 className="text-lg font-semibold text-gray-900">Telegram koppelen</h2>
			<p className="mt-1 text-sm text-gray-500">
				Ontvang meldingen van nieuwe berichten in Telegram en reageer direct vanuit de app.
			</p>

			{error && (
				<div
					role="alert"
					className="mt-4 rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
				>
					{error}
				</div>
			)}

			<div className="mt-4 rounded-lg border border-gray-200 bg-white p-6">
				{linked ? (
					<div className="flex items-start justify-between gap-4">
						<div>
							<p className="text-sm font-medium text-gray-900">Telegram gekoppeld</p>
							{telegramUsername && (
								<p className="mt-1 text-sm text-gray-500">
									Gebruikersnaam: <span className="font-mono">@{telegramUsername}</span>
								</p>
							)}
							<p className="mt-2 text-xs text-gray-400">
								Je ontvangt Telegram-notificaties bij nieuwe inbox-berichten.
							</p>
						</div>
						<button
							type="button"
							onClick={handleUnlink}
							disabled={status === "unlinking"}
							className="shrink-0 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
						>
							{status === "unlinking" ? "Ontkoppelen..." : "Ontkoppelen"}
						</button>
					</div>
				) : (
					<div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
						<div className="text-sm text-gray-600">
							<p>Je hebt Telegram nog niet gekoppeld aan je profiel.</p>
							<p className="mt-2 text-xs text-gray-400">
								Na klikken opent Telegram in een nieuw tabblad. Bevestig daar met{" "}
								<span className="font-mono">/start</span> om de koppeling te voltooien.
							</p>
						</div>
						<button
							type="button"
							onClick={handleLink}
							disabled={status === "generating"}
							className="shrink-0 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
						>
							{status === "generating" ? "Moment..." : "Koppel Telegram"}
						</button>
					</div>
				)}
			</div>
		</div>
	);
}
