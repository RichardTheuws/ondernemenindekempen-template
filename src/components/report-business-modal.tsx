"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface ReportBusinessModalProps {
	entityType: string;
	entityId: number;
	entityName: string;
	isOpen: boolean;
	onClose: () => void;
}

const REASONS = [
	{ value: "incorrect_data", label: "Mijn gegevens kloppen niet (rectificatie, AVG art. 16)" },
	{ value: "objection", label: "Ik maak bezwaar tegen vermelding (AVG art. 21)" },
	{ value: "closed", label: "Bedrijf is opgeheven of gestopt" },
	{ value: "incorrect", label: "Dit is een holding/stichting die niet publiek hoort" },
	{ value: "spam", label: "Spam, misbruik of nep-vermelding" },
	{ value: "other", label: "Andere reden" },
] as const;

export default function ReportBusinessModal({
	entityType,
	entityId,
	entityName,
	isOpen,
	onClose,
}: ReportBusinessModalProps) {
	const [reason, setReason] = useState<string>("");
	const [description, setDescription] = useState("");
	const [email, setEmail] = useState("");
	const [honeypot, setHoneypot] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [success, setSuccess] = useState(false);
	const dialogRef = useRef<HTMLDialogElement>(null);
	const firstFocusRef = useRef<HTMLInputElement>(null);

	// Open/close the native dialog
	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;

		if (isOpen && !dialog.open) {
			dialog.showModal();
			// Focus the first radio after opening
			setTimeout(() => firstFocusRef.current?.focus(), 50);
		} else if (!isOpen && dialog.open) {
			dialog.close();
		}
	}, [isOpen]);

	// Handle escape key (native dialog handles this, but we sync state)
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

	// Reset form on open
	useEffect(() => {
		if (isOpen) {
			setReason("");
			setDescription("");
			setEmail("");
			setHoneypot("");
			setError(null);
			setSuccess(false);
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

			if (reason === "other" && !description.trim()) {
				setError("Toelichting is verplicht bij 'Overig'.");
				return;
			}

			if (description.length > 1000) {
				setError("Toelichting mag maximaal 1000 tekens bevatten.");
				return;
			}

			setSubmitting(true);

			try {
				const res = await fetch("/api/rapporten", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						entityType,
						entityId,
						reason,
						description: description.trim() || undefined,
						reporterEmail: email.trim() || undefined,
						honeypot: honeypot || undefined,
					}),
				});

				if (!res.ok) {
					const data = await res.json().catch(() => null);
					setError(data?.error ?? "Er ging iets mis. Probeer het opnieuw.");
					return;
				}

				setSuccess(true);
				setTimeout(() => {
					onClose();
				}, 2000);
			} catch {
				setError("Er ging iets mis. Probeer het opnieuw.");
			} finally {
				setSubmitting(false);
			}
		},
		[reason, description, email, honeypot, entityType, entityId, onClose],
	);

	// Click on backdrop closes modal
	const handleBackdropClick = useCallback(
		(e: React.MouseEvent<HTMLDialogElement>) => {
			if (e.target === dialogRef.current) {
				onClose();
			}
		},
		[onClose],
	);

	return (
		<dialog
			ref={dialogRef}
			onClick={handleBackdropClick}
			onKeyDown={(e) => {
				if (e.key === "Escape") onClose();
			}}
			className="m-0 mx-auto my-auto w-full max-w-md rounded-xl border border-gray-200 bg-white p-0 shadow-xl backdrop:bg-black/40"
			aria-label={`Rapporteer ${entityName}`}
		>
			<div className="p-6">
				{/* Header */}
				<div className="mb-5 flex items-center justify-between">
					<h2 className="text-lg font-semibold text-gray-900">Verwijderverzoek</h2>
					<button
						type="button"
						onClick={onClose}
						className="flex h-11 w-11 items-center justify-center rounded-md text-gray-500 hover:bg-gray-100 hover:text-gray-700"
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

				{success ? (
					<div className="rounded-lg bg-emerald-50 p-4 text-center">
						<svg
							className="mx-auto mb-2 h-8 w-8 text-emerald-500"
							fill="none"
							viewBox="0 0 24 24"
							strokeWidth={1.5}
							stroke="currentColor"
							aria-hidden="true"
						>
							<path
								strokeLinecap="round"
								strokeLinejoin="round"
								d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
							/>
						</svg>
						<p className="text-sm font-medium text-emerald-800">
							Bedankt voor je melding. We bekijken dit zo snel mogelijk.
						</p>
					</div>
				) : (
					<form onSubmit={handleSubmit}>
						<div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2.5 text-xs text-amber-800">
							Via dit formulier kun je een rectificatie- of bezwaarverzoek indienen, of een profiel
							laten verwijderen. Verzoeken worden handmatig door de beheerder verwerkt. Wil je je
							gegevens zelf direct bijwerken? Dat kan door het profiel{" "}
							<a href="/profiel-claimen" className="font-medium underline">
								in beheer te nemen
							</a>
							.
						</div>
						<p className="mb-4 text-sm text-gray-600">
							Wat klopt er niet aan <strong>{entityName}</strong>?
						</p>

						{/* Reason radio buttons */}
						<fieldset className="mb-4">
							<legend className="mb-2 text-sm font-medium text-gray-700">Reden</legend>
							<div className="space-y-2">
								{REASONS.map((r, i) => (
									<label
										key={r.value}
										className="flex items-center gap-3 rounded-lg border border-gray-200 px-3 py-2.5 cursor-pointer hover:bg-gray-50 has-[:checked]:border-[#0C7ABF] has-[:checked]:bg-blue-50/50"
									>
										<input
											ref={i === 0 ? firstFocusRef : undefined}
											type="radio"
											name="reason"
											value={r.value}
											checked={reason === r.value}
											onChange={(e) => setReason(e.target.value)}
											className="h-4 w-4 border-gray-300 text-[#0C7ABF] focus:ring-[#0C7ABF]"
										/>
										<span className="text-sm text-gray-700">{r.label}</span>
									</label>
								))}
							</div>
						</fieldset>

						{/* Description textarea */}
						<div className="mb-4">
							<label
								htmlFor="report-description"
								className="mb-1.5 block text-sm font-medium text-gray-700"
							>
								Toelichting{reason === "other" ? " (verplicht)" : " (optioneel)"}
							</label>
							<textarea
								id="report-description"
								value={description}
								onChange={(e) => setDescription(e.target.value)}
								placeholder="Beschrijf wat er niet klopt..."
								rows={3}
								maxLength={1000}
								className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
							<p className="mt-1 text-xs text-gray-400">{description.length}/1000</p>
						</div>

						{/* Email input */}
						<div className="mb-4">
							<label
								htmlFor="report-email"
								className="mb-1.5 block text-sm font-medium text-gray-700"
							>
								Je e-mailadres (optioneel)
							</label>
							<input
								id="report-email"
								type="email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="Voor terugkoppeling over je melding"
								className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
						</div>

						{/* Honeypot — hidden from humans and screen readers */}
						<div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
							<label htmlFor="report-hp">
								Laat dit veld leeg
								<input
									id="report-hp"
									type="text"
									value={honeypot}
									onChange={(e) => setHoneypot(e.target.value)}
									tabIndex={-1}
									autoComplete="off"
								/>
							</label>
						</div>

						{/* Error message */}
						{error && (
							<div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
								{error}
							</div>
						)}

						{/* Actions */}
						<div className="flex items-center justify-end gap-3">
							<button
								type="button"
								onClick={onClose}
								className="rounded-lg px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
							>
								Annuleren
							</button>
							<button
								type="submit"
								disabled={submitting}
								className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
							>
								{submitting ? "Versturen..." : "Versturen"}
							</button>
						</div>
					</form>
				)}
			</div>
		</dialog>
	);
}
