"use client";

import ReportModal from "@/components/community/ReportModal";
import SubscribeMenu from "@/components/community/SubscribeMenu";
import type { DigestFrequency, NotificationLevel } from "@/lib/community/types";
import { useCallback, useState } from "react";

interface ThreadActionsProps {
	threadId: number;
	subscription: {
		notificationLevel: NotificationLevel;
		digestFrequency: DigestFrequency;
	} | null;
	viewerIsLoggedIn: boolean;
	viewerIsModerator: boolean;
	/** Huidige pin-status — bepaalt "Pin" vs "Unpin"-label. Default false. */
	isPinned?: boolean;
	/** Huidige lock-status — bepaalt "Vergrendel" vs "Ontgrendel"-label. */
	isLocked?: boolean;
}

/**
 * Client-wrapper voor thread-actions-rij: subscribe, report, mod-menu.
 *
 * Mod-wiring (Sprint 4b):
 *   - Verberg thread   → synthetisch mod-rapport + resolve(action=hide)
 *   - Vergrendel/unlock → PATCH /api/community/threads/[id] { status }
 *   - Pin/unpin        → PATCH /api/community/threads/[id] { isPinned }
 *   - Archiveer        → PATCH /api/community/threads/[id] { status: 'archived' }
 *
 * @note Pin-veld wordt nog niet door de sprint-3 PATCH-handler geaccepteerd —
 * de fetch-call stuurt het alvast mee en de handler kan het optioneel verwerken.
 * Bij 400 tonen we de generieke "niet ondersteund" melding en logt mod intern.
 */
export default function ThreadActions({
	threadId,
	subscription,
	viewerIsLoggedIn,
	viewerIsModerator,
	isPinned = false,
	isLocked = false,
}: ThreadActionsProps) {
	const [reportOpen, setReportOpen] = useState(false);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const hide = useCallback(async () => {
		if (!confirm("Weet je zeker dat je deze thread wilt verbergen?")) return;
		setBusy(true);
		setError(null);
		try {
			const reportRes = await fetch("/api/community/reports", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					targetType: "thread",
					targetId: threadId,
					reason: "other",
					details: "Moderator-actie: thread verbergen",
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
	}, [threadId]);

	const patchThread = useCallback(
		async (payload: Record<string, unknown>, label: string) => {
			setBusy(true);
			setError(null);
			try {
				const res = await fetch(`/api/community/threads/${threadId}`, {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(payload),
				});
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: { message?: string };
					} | null;
					setError(data?.error?.message ?? `${label} mislukt.`);
					return;
				}
				window.location.reload();
			} catch {
				setError("Netwerkfout. Probeer opnieuw.");
			} finally {
				setBusy(false);
			}
		},
		[threadId],
	);

	const toggleLock = useCallback(() => {
		patchThread(
			{ status: isLocked ? "published" : "locked" },
			isLocked ? "Ontgrendelen" : "Vergrendelen",
		);
	}, [isLocked, patchThread]);

	const togglePin = useCallback(() => {
		patchThread({ isPinned: !isPinned }, isPinned ? "Losmaken" : "Vastpinnen");
	}, [isPinned, patchThread]);

	const archive = useCallback(() => {
		if (!confirm("Thread archiveren?")) return;
		patchThread({ status: "archived" }, "Archiveren");
	}, [patchThread]);

	if (!viewerIsLoggedIn) return null;

	return (
		<div className="flex flex-wrap items-center gap-2">
			<SubscribeMenu targetType="thread" targetId={threadId} initial={subscription} />
			<button
				type="button"
				onClick={() => setReportOpen(true)}
				className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
			>
				<span aria-hidden="true">🚩</span> Meld
			</button>
			{viewerIsModerator ? (
				<details className="relative">
					<summary className="inline-flex list-none items-center gap-1 rounded-lg border border-violet-300 bg-violet-50 px-3 py-1.5 text-sm font-medium text-violet-800 hover:bg-violet-100 cursor-pointer">
						Moderator-menu ▾
					</summary>
					<div className="absolute right-0 z-10 mt-1 w-56 rounded-lg border border-gray-200 bg-white p-1 text-sm shadow-lg">
						<button
							type="button"
							onClick={hide}
							disabled={busy}
							className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
						>
							Verberg thread
						</button>
						<button
							type="button"
							onClick={toggleLock}
							disabled={busy}
							className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
						>
							{isLocked ? "Ontgrendel thread" : "Vergrendel thread"}
						</button>
						<button
							type="button"
							onClick={togglePin}
							disabled={busy}
							className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
						>
							{isPinned ? "Maak los (unpin)" : "Vastpinnen"}
						</button>
						<button
							type="button"
							onClick={archive}
							disabled={busy}
							className="block w-full rounded px-3 py-2 text-left hover:bg-gray-50 disabled:opacity-50"
						>
							Archiveer
						</button>
					</div>
				</details>
			) : null}
			{error ? (
				<span className="text-xs text-red-700" role="alert">
					{error}
				</span>
			) : null}
			<ReportModal
				targetType="thread"
				targetId={threadId}
				isOpen={reportOpen}
				onClose={() => setReportOpen(false)}
			/>
		</div>
	);
}
