"use client";

import {
	type ModQueueEntry,
	REPORT_REASON_LABELS,
	REPORT_STATUS_LABELS,
	type ReportStatus,
} from "@/lib/community/types";
import { useCallback, useEffect, useState } from "react";

interface Props {
	initialStatus: "open" | "all";
}

type ResolveAction = "hide" | "no_action" | "dismissed";

/**
 * Client-side mod-queue table.
 *
 * Data-fetch via GET /api/admin/community/reports — bestaande Sprint 3-endpoint.
 * Resolve via POST /api/admin/community/reports/[id]/resolve met 3 keuzes:
 *   - "Verberg" → resolution=resolved_hidden, action=hide (voor thread/comment/listing)
 *   - "Geen actie" → resolution=resolved_ok, action=no_action
 *   - "Afgewezen" → resolution=dismissed, action=no_action
 *
 * Mobile: elke entry rendeert als stacked kaart (niet als tabel-rij).
 */
export default function ReportsModQueue({ initialStatus }: Props) {
	const [entries, setEntries] = useState<ModQueueEntry[]>([]);
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState<string | null>(null);
	const [busyId, setBusyId] = useState<number | null>(null);

	const load = useCallback(async () => {
		setLoading(true);
		setError(null);
		try {
			const url = `/api/admin/community/reports?status=${initialStatus === "all" ? "all" : "open"}`;
			const res = await fetch(url, { cache: "no-store" });
			if (!res.ok) {
				setError("Kan rapporten niet laden.");
				return;
			}
			const data = (await res.json()) as { reports: ModQueueEntry[] };
			setEntries(data.reports ?? []);
		} catch {
			setError("Netwerkfout bij laden rapporten.");
		} finally {
			setLoading(false);
		}
	}, [initialStatus]);

	useEffect(() => {
		load();
	}, [load]);

	const resolve = useCallback(
		async (reportId: number, action: ResolveAction, entry: ModQueueEntry) => {
			const confirmMsg =
				action === "hide"
					? "Content verbergen?"
					: action === "no_action"
						? "Melding sluiten zonder actie?"
						: "Melding afwijzen (duplicaat/ongeldig)?";
			if (!confirm(confirmMsg)) return;
			setBusyId(reportId);
			try {
				const resolution: ReportStatus =
					action === "hide"
						? "resolved_hidden"
						: action === "dismissed"
							? "dismissed"
							: "resolved_ok";
				const targetAction =
					action === "hide"
						? entry.report.targetType === "listing"
							? "hide"
							: "hide"
						: "no_action";
				const res = await fetch(`/api/admin/community/reports/${reportId}/resolve`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						resolution,
						action: targetAction,
						publicReason:
							action === "hide"
								? "Content verborgen na beoordeling."
								: action === "no_action"
									? "Geen overtreding geconstateerd."
									: undefined,
					}),
				});
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: { message?: string };
					} | null;
					alert(data?.error?.message ?? "Afhandelen mislukt.");
					return;
				}
				await load();
			} catch {
				alert("Netwerkfout bij afhandelen.");
			} finally {
				setBusyId(null);
			}
		},
		[load],
	);

	if (loading) {
		return (
			<div className="space-y-3" aria-busy="true">
				{[1, 2, 3].map((n) => (
					<div key={n} className="h-40 animate-pulse rounded-lg bg-gray-100" />
				))}
			</div>
		);
	}

	if (error) {
		return (
			<div className="rounded-lg bg-red-50 p-4 text-sm text-red-700" role="alert">
				{error}
				<button
					type="button"
					onClick={load}
					className="ml-3 rounded-md border border-red-300 px-2 py-1 text-xs hover:bg-red-100"
				>
					Opnieuw proberen
				</button>
			</div>
		);
	}

	if (entries.length === 0) {
		return (
			<p className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-6 text-center text-sm text-gray-700">
				Geen rapporten in deze weergave.
			</p>
		);
	}

	return (
		<ul className="space-y-3">
			{entries.map((e) => (
				<li key={e.report.id} className="rounded-lg border border-gray-200 bg-white p-4 shadow-sm">
					<div className="flex flex-wrap items-center gap-2 text-xs text-gray-500">
						<span className="rounded bg-violet-100 px-2 py-0.5 font-medium text-violet-800">
							Rapport #{e.report.id}
						</span>
						<span className="rounded bg-gray-100 px-2 py-0.5">{e.report.targetType}</span>
						<span>{REPORT_STATUS_LABELS[e.report.status]}</span>
						<time dateTime={new Date(e.report.createdAt * 1000).toISOString()}>
							{new Date(e.report.createdAt * 1000).toLocaleString("nl-NL")}
						</time>
					</div>
					<h3 className="mt-2 text-sm font-semibold text-gray-900">
						{e.targetSnapshot.title ?? "(geen titel)"}
					</h3>
					<p className="mt-1 text-xs text-gray-600">
						Gemeld door: <strong>{e.reporterName ?? "onbekend"}</strong> · Auteur:{" "}
						<strong>{e.targetAuthorName ?? "onbekend"}</strong> · {e.openReportCount} open rapporten
						tegen dit target
					</p>
					<p className="mt-2 text-sm text-gray-700">
						<strong>Reden:</strong> {REPORT_REASON_LABELS[e.report.reason]}
						{e.report.details ? (
							<>
								<br />
								<span className="italic">"{e.report.details}"</span>
							</>
						) : null}
					</p>
					{e.targetSnapshot.body ? (
						<div className="mt-3 rounded-md border border-gray-100 bg-gray-50 p-3 text-sm text-gray-700">
							<p className="line-clamp-4 whitespace-pre-wrap">{e.targetSnapshot.body}</p>
							{e.targetSnapshot.url ? (
								<a
									href={e.targetSnapshot.url}
									className="mt-1 inline-block text-xs text-[#0C7ABF] underline"
									target="_blank"
									rel="noreferrer"
								>
									Bekijk in context →
								</a>
							) : null}
						</div>
					) : null}
					{e.report.status === "open" || e.report.status === "under_review" ? (
						<div className="mt-3 flex flex-wrap gap-2">
							<button
								type="button"
								onClick={() => resolve(e.report.id, "hide", e)}
								disabled={busyId === e.report.id}
								className="rounded-lg border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
							>
								Verberg
							</button>
							<button
								type="button"
								onClick={() => resolve(e.report.id, "no_action", e)}
								disabled={busyId === e.report.id}
								className="rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-sm font-medium text-emerald-700 hover:bg-emerald-50 disabled:opacity-50"
							>
								Geen actie
							</button>
							<button
								type="button"
								onClick={() => resolve(e.report.id, "dismissed", e)}
								disabled={busyId === e.report.id}
								className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
							>
								Afwijzen
							</button>
						</div>
					) : (
						<p className="mt-2 text-xs text-gray-500">Al afgehandeld.</p>
					)}
				</li>
			))}
		</ul>
	);
}
