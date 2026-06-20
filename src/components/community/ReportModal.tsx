"use client";

import { REPORT_REASONS, REPORT_REASON_LABELS, type ReportReason } from "@/lib/community/types";
import { useCallback, useEffect, useRef, useState } from "react";

interface ReportModalProps {
	targetType: "thread" | "comment" | "listing" | "user_profile";
	targetId: number;
	isOpen: boolean;
	onClose: () => void;
	onSuccess?: () => void;
}

/**
 * 3-klik report-flow modal voor community-content.
 *
 * Flow: (1) open, (2) kies reden, (3) submit. Bij reason=`other` is toelichting
 * verplicht (matcht API-validatie).
 *
 * Pattern hergebruikt uit `report-business-modal.tsx`:
 *   - native `<dialog>` met `showModal()`
 *   - backdrop-click sluit
 *   - Escape sluit
 *   - focus-terugkeer naar trigger (Browser-default door dialog)
 */
export default function ReportModal({
	targetType,
	targetId,
	isOpen,
	onClose,
	onSuccess,
}: ReportModalProps) {
	const [reason, setReason] = useState<ReportReason | "">("");
	const [details, setDetails] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [successShown, setSuccessShown] = useState(false);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const firstFocusRef = useRef<HTMLInputElement>(null);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (isOpen && !dialog.open) {
			dialog.showModal();
			setTimeout(() => firstFocusRef.current?.focus(), 50);
		} else if (!isOpen && dialog.open) {
			dialog.close();
		}
	}, [isOpen]);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		function handleCancel(e: Event) {
			e.preventDefault();
			onClose();
		}
		dialog.addEventListener("cancel", handleCancel);
		return () => dialog.removeEventListener("cancel", handleCancel);
	}, [onClose]);

	useEffect(() => {
		if (isOpen) {
			setReason("");
			setDetails("");
			setError(null);
			setSuccessShown(false);
		}
	}, [isOpen]);

	const handleSubmit = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			setError(null);
			if (!reason) {
				setError("Selecteer een reden.");
				return;
			}
			if (reason === "other" && details.trim().length < 3) {
				setError("Bij 'Anders' is een korte toelichting verplicht (min. 3 tekens).");
				return;
			}
			setSubmitting(true);
			try {
				const res = await fetch("/api/community/reports", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						targetType,
						targetId,
						reason,
						details: details.trim() || undefined,
						// Sprint 4a: ALTCHA-stub. Server accepteert elke non-empty string in Sprint 2/3.
						// Sprint 5 vult echte verify in.
						altchaSolution: "stub",
					}),
				});
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: { message?: string };
					} | null;
					setError(data?.error?.message ?? "Versturen mislukt. Probeer opnieuw.");
					return;
				}
				setSuccessShown(true);
				onSuccess?.();
				setTimeout(onClose, 2000);
			} catch {
				setError("Versturen mislukt. Controleer je verbinding.");
			} finally {
				setSubmitting(false);
			}
		},
		[reason, details, targetType, targetId, onClose, onSuccess],
	);

	const handleBackdrop = useCallback(
		(e: React.MouseEvent<HTMLDialogElement>) => {
			if (e.target === dialogRef.current) onClose();
		},
		[onClose],
	);

	return (
		<dialog
			ref={dialogRef}
			onClick={handleBackdrop}
			onKeyDown={(e) => {
				if (e.key === "Escape") onClose();
			}}
			className="m-0 mx-auto my-auto w-full max-w-md rounded-xl border border-gray-200 bg-white p-0 shadow-xl backdrop:bg-black/40"
			aria-label="Melding maken"
		>
			<div className="p-6">
				<div className="mb-5 flex items-center justify-between">
					<h2 className="text-lg font-semibold text-gray-900">Meld deze bijdrage</h2>
					<button
						type="button"
						onClick={onClose}
						className="flex h-11 w-11 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100"
						aria-label="Sluiten"
					>
						<svg
							className="h-5 w-5"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
							aria-hidden="true"
						>
							<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
						</svg>
					</button>
				</div>

				{successShown ? (
					<div className="rounded-lg bg-emerald-50 p-4 text-center text-sm text-emerald-800">
						Bedankt voor je melding. Een moderator bekijkt dit binnen 24 uur.
					</div>
				) : (
					<form onSubmit={handleSubmit}>
						<fieldset className="mb-4">
							<legend className="mb-2 text-sm font-medium text-gray-700">Reden</legend>
							<div className="space-y-2">
								{REPORT_REASONS.map((r, i) => (
									<label
										key={r}
										className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 cursor-pointer hover:bg-gray-50 has-[:checked]:border-[#0C7ABF] has-[:checked]:bg-blue-50/50"
									>
										<input
											ref={i === 0 ? firstFocusRef : undefined}
											type="radio"
											name="reason"
											value={r}
											checked={reason === r}
											onChange={() => setReason(r)}
											className="h-4 w-4 border-gray-300 text-[#0C7ABF] focus:ring-[#0C7ABF]"
										/>
										<span className="text-sm text-gray-700">{REPORT_REASON_LABELS[r]}</span>
									</label>
								))}
							</div>
						</fieldset>

						<div className="mb-4">
							<label
								htmlFor="report-details"
								className="mb-1.5 block text-sm font-medium text-gray-700"
							>
								Toelichting{reason === "other" ? " (verplicht)" : " (optioneel)"}
							</label>
							<textarea
								id="report-details"
								value={details}
								onChange={(e) => setDetails(e.target.value)}
								placeholder="Beschrijf kort wat er niet in orde is..."
								rows={3}
								maxLength={1000}
								className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
							<p className="mt-1 text-xs text-gray-400">{details.length}/1000</p>
						</div>

						<p className="mb-4 text-xs text-gray-500">
							Je melding is anoniem voor de auteur. De moderator ziet wel wie gemeld heeft.
						</p>

						{error ? (
							<div
								className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700"
								role="alert"
							>
								{error}
							</div>
						) : null}

						<div className="flex items-center justify-end gap-3">
							<button
								type="button"
								onClick={onClose}
								className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
							>
								Annuleer
							</button>
							<button
								type="submit"
								disabled={submitting || !reason}
								className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
							>
								{submitting ? "Versturen…" : "Meld"}
							</button>
						</div>
					</form>
				)}
			</div>
		</dialog>
	);
}
