"use client";

import { useCallback, useEffect, useRef } from "react";

interface ThinkAgainModalProps {
	isOpen: boolean;
	/** Wat gebeurt er bij "Toch direct plaatsen" (skip cooldown). */
	onForcePublish: () => void;
	/** Wat gebeurt er bij "Wacht 5 minuten". */
	onWait: () => void;
	onClose: () => void;
}

/**
 * "Even adem halen?"-cooldown-modal voor escalerende posts.
 *
 * Sprint 4a: component bestaat wel, maar wordt pas in Sprint 5 getriggerd door
 * LLM-signaalwoord-detectie op de backend. Tot die tijd: inactief.
 *
 * Tone-of-voice per brief 04 §4.16:
 *   - Neutraal, niet verwijtend.
 *   - Ruimte voor bewuste keuze ("Misschien is het bewust en passend").
 *   - Geen emoji, geen uitroeptekens.
 *   - Altijd "Toch direct plaatsen"-optie (geen blocker).
 */
export default function ThinkAgainModal({
	isOpen,
	onForcePublish,
	onWait,
	onClose,
}: ThinkAgainModalProps) {
	const dialogRef = useRef<HTMLDialogElement>(null);

	useEffect(() => {
		const dialog = dialogRef.current;
		if (!dialog) return;
		if (isOpen && !dialog.open) dialog.showModal();
		else if (!isOpen && dialog.open) dialog.close();
	}, [isOpen]);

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
			aria-labelledby="cooldown-title"
		>
			<div className="p-6">
				<div className="mb-4 flex items-center justify-between">
					<h2 id="cooldown-title" className="text-lg font-semibold text-gray-900">
						Even adem halen?
					</h2>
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
				<p className="mb-2 text-sm text-gray-700">
					Je bericht bevat woorden of opmaak die soms te fel overkomen.
				</p>
				<p className="mb-4 text-sm text-gray-700">
					Niet erg — misschien is het bewust en passend. Wil je het nog 5 minuten laten staan?
				</p>
				<p className="mb-6 text-xs text-gray-500">We houden je concept vast.</p>

				<div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
					<button
						type="button"
						onClick={onForcePublish}
						className="rounded-lg border border-gray-300 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						Toch direct plaatsen
					</button>
					<button
						type="button"
						onClick={onWait}
						className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
					>
						Wacht 5 minuten
					</button>
				</div>
			</div>
		</dialog>
	);
}
