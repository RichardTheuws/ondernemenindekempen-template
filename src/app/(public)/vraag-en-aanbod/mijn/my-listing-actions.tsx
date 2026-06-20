"use client";

import type { ListingStatus } from "@/lib/classifieds/types";
import Link from "next/link";
import { useCallback, useState } from "react";

interface Props {
	slug: string;
	status: ListingStatus;
	isExpired: boolean;
}

/**
 * Inline action-row voor mijn-listings-dashboard.
 *
 * Actief → "Bewerken" (detail-page), "Verleng", "Sluit nu"
 * Verlopen → "Heropen" (renew 30 dagen), "Archiveer" (close)
 * Concept / hidden → "Bewerken"
 * Gesloten → "Bekijk"
 */
export default function MyListingActions({ slug, status, isExpired }: Props) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const renew = useCallback(
		async (days: number) => {
			setBusy(true);
			setError(null);
			try {
				const res = await fetch(`/api/vraag-en-aanbod/${slug}/renew`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ days }),
				});
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: { message?: string };
					} | null;
					setError(data?.error?.message ?? "Verlengen mislukt.");
					return;
				}
				window.location.reload();
			} catch {
				setError("Netwerkfout.");
			} finally {
				setBusy(false);
			}
		},
		[slug],
	);

	const close = useCallback(async () => {
		if (!confirm("Listing definitief sluiten?")) return;
		setBusy(true);
		setError(null);
		try {
			const res = await fetch(`/api/vraag-en-aanbod/${slug}/close`, { method: "POST" });
			if (!res.ok) {
				setError("Sluiten mislukt.");
				return;
			}
			window.location.reload();
		} catch {
			setError("Netwerkfout.");
		} finally {
			setBusy(false);
		}
	}, [slug]);

	const isActive = status === "published" && !isExpired;
	const isClosed = status === "closed" || status === "hidden";

	return (
		<div className="flex flex-wrap items-center gap-2 sm:flex-col sm:items-end">
			<Link
				href={`/vraag-en-aanbod/${slug}`}
				className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
			>
				Bekijk
			</Link>
			{isActive ? (
				<>
					<button
						type="button"
						onClick={() => renew(30)}
						disabled={busy}
						className="rounded-lg border border-[#0C7ABF] bg-white px-3 py-1.5 text-sm font-medium text-[#0C7ABF] hover:bg-blue-50 disabled:opacity-50"
					>
						Verleng 30 dagen
					</button>
					<button
						type="button"
						onClick={close}
						disabled={busy}
						className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
					>
						Sluit nu
					</button>
				</>
			) : null}
			{isExpired && !isClosed ? (
				<button
					type="button"
					onClick={() => renew(30)}
					disabled={busy}
					className="rounded-lg bg-[#0C7ABF] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
				>
					Heropen met 30 dagen
				</button>
			) : null}
			{error ? (
				<span className="text-xs text-red-700" role="alert">
					{error}
				</span>
			) : null}
		</div>
	);
}
