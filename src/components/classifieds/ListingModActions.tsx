"use client";

import ReportModal from "@/components/community/ReportModal";
import { useCallback, useState } from "react";

interface ListingModActionsProps {
	listingId: number;
	listingSlug: string;
	/** Is current user a moderator? Non-mods zien helemaal geen knop. */
	viewerIsModerator: boolean;
}

/**
 * Mod-acties dropdown voor listings.
 *
 * Wiring:
 *   - "Verberg listing"        → POST /api/admin/community/reports  (synthetische
 *                                 report + direct resolve action=`hide`,
 *                                 resolution=`resolved_hidden`).
 *   - "Sluit listing"          → POST /api/vraag-en-aanbod/[slug]/close
 *                                 (herbruikt bestaand auteur/mod-close endpoint).
 *   - "Open rapport maken"     → open ReportModal (normale flow, niet strict
 *                                 mod-only — voor "deze moet beoordeeld").
 *
 * Alleen zichtbaar als `viewerIsModerator=true`.
 */
export default function ListingModActions({
	listingId,
	listingSlug,
	viewerIsModerator,
}: ListingModActionsProps) {
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [reportOpen, setReportOpen] = useState(false);

	const hide = useCallback(async () => {
		if (!confirm("Weet je zeker dat je deze plaatsing wilt verbergen?")) return;
		setBusy(true);
		setError(null);
		try {
			// One-step hide = open moderator report + resolve with `hide`.
			const reportRes = await fetch("/api/community/reports", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					targetType: "listing",
					targetId: listingId,
					reason: "other",
					details: "Moderator-actie: listing verbergen",
					altchaSolution: "stub",
				}),
			});
			const reportJson = (await reportRes.json().catch(() => null)) as {
				ok?: boolean;
				reportId?: number;
				error?: { message?: string };
			} | null;
			if (!reportRes.ok || !reportJson?.ok || !reportJson.reportId) {
				setError(reportJson?.error?.message ?? "Verbergen mislukt.");
				return;
			}
			const resolveRes = await fetch(
				`/api/admin/community/reports/${reportJson.reportId}/resolve`,
				{
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						resolution: "resolved_hidden",
						action: "hide",
						publicReason: "Moderatie: verborgen.",
					}),
				},
			);
			if (!resolveRes.ok) {
				setError("Verbergen mislukt bij resolve-stap.");
				return;
			}
			window.location.reload();
		} catch {
			setError("Netwerkfout. Probeer opnieuw.");
		} finally {
			setBusy(false);
		}
	}, [listingId]);

	const close = useCallback(async () => {
		if (!confirm("Plaatsing definitief sluiten?")) return;
		setBusy(true);
		setError(null);
		try {
			const res = await fetch(`/api/vraag-en-aanbod/${listingSlug}/close`, { method: "POST" });
			if (!res.ok) {
				setError("Sluiten mislukt.");
				return;
			}
			window.location.reload();
		} catch {
			setError("Netwerkfout. Probeer opnieuw.");
		} finally {
			setBusy(false);
		}
	}, [listingSlug]);

	if (!viewerIsModerator) return null;

	return (
		<div className="flex flex-wrap items-center gap-2">
			<details className="relative">
				<summary
					className="inline-flex list-none cursor-pointer items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100"
					aria-label="Moderator-menu openen"
				>
					Moderator-menu ▾
				</summary>
				<div className="absolute right-0 z-10 mt-1 w-56 rounded-lg border border-gray-200 bg-white p-1 text-sm shadow-lg">
					<button
						type="button"
						onClick={hide}
						disabled={busy}
						className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
					>
						Verberg plaatsing
					</button>
					<button
						type="button"
						onClick={close}
						disabled={busy}
						className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
					>
						Sluit plaatsing
					</button>
					<button
						type="button"
						onClick={() => setReportOpen(true)}
						disabled={busy}
						className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
					>
						Maak rapport aan
					</button>
				</div>
			</details>
			{error ? (
				<span className="text-xs text-red-700" role="alert">
					{error}
				</span>
			) : null}
			<ReportModal
				targetType="listing"
				targetId={listingId}
				isOpen={reportOpen}
				onClose={() => setReportOpen(false)}
			/>
		</div>
	);
}
