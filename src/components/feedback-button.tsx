"use client";

import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";

type FeedbackType = "bug" | "suggestie" | "vraag";

const TYPE_OPTIONS: { value: FeedbackType; label: string }[] = [
	{ value: "bug", label: "Bug" },
	{ value: "suggestie", label: "Suggestie" },
	{ value: "vraag", label: "Vraag" },
];

export default function FeedbackButton() {
	const pathname = usePathname();
	const [isOpen, setIsOpen] = useState(false);
	const [type, setType] = useState<FeedbackType>("suggestie");
	const [description, setDescription] = useState("");
	const [email, setEmail] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [success, setSuccess] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [characterVisible, setCharacterVisible] = useState(false);
	const panelRef = useRef<HTMLDivElement>(null);
	const buttonRef = useRef<HTMLButtonElement>(null);
	const [panelBottom, setPanelBottom] = useState(80);

	// Listen for the site-character balloon opening/closing so we can hide
	// ourselves while it's visible — both sit bottom-right and would overlap.
	useEffect(() => {
		const show = () => setCharacterVisible(true);
		const hide = () => setCharacterVisible(false);
		window.addEventListener("oidk:character-visible", show);
		window.addEventListener("oidk:character-hidden", hide);
		return () => {
			window.removeEventListener("oidk:character-visible", show);
			window.removeEventListener("oidk:character-hidden", hide);
		};
	}, []);

	// Mobile bottom nav is visible on public pages only (not /profiel, not /admin)
	const hasBottomNav = !pathname.startsWith("/profiel") && !pathname.startsWith("/admin");

	// Visibility decided AFTER all hooks so hook order stays stable across
	// renders (Rules of Hooks — early returns before hooks throw React #300).
	const hidden = pathname.startsWith("/admin") || characterVisible;

	const resetForm = useCallback(() => {
		setType("suggestie");
		setDescription("");
		setEmail("");
		setError(null);
		setSuccess(false);
	}, []);

	const handleClose = useCallback(() => {
		setIsOpen(false);
		// Focus terug naar trigger voor keyboard-users — wacht tot na de
		// close-animatie (300ms transition).
		setTimeout(() => {
			resetForm();
			buttonRef.current?.focus();
		}, 300);
	}, [resetForm]);

	// Close on click outside
	useEffect(() => {
		if (!isOpen) return;

		function handleClick(e: MouseEvent) {
			if (
				panelRef.current &&
				!panelRef.current.contains(e.target as Node) &&
				buttonRef.current &&
				!buttonRef.current.contains(e.target as Node)
			) {
				handleClose();
			}
		}

		const timer = setTimeout(() => {
			document.addEventListener("click", handleClick);
		}, 10);

		return () => {
			clearTimeout(timer);
			document.removeEventListener("click", handleClick);
		};
	}, [isOpen, handleClose]);

	// Auto-close on success
	useEffect(() => {
		if (!success) return;
		const timer = setTimeout(handleClose, 2000);
		return () => clearTimeout(timer);
	}, [success, handleClose]);

	// Close panel on route change
	// biome-ignore lint/correctness/useExhaustiveDependencies: close when pathname changes
	useEffect(() => {
		if (isOpen) handleClose();
	}, [pathname]);

	// Position panel above the button
	useEffect(() => {
		if (isOpen && buttonRef.current) {
			const rect = buttonRef.current.getBoundingClientRect();
			const bottomOffset = window.innerHeight - rect.top + 8;
			setPanelBottom(bottomOffset);
		}
	}, [isOpen]);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		setError(null);

		if (!description.trim()) {
			setError("Beschrijving is verplicht.");
			return;
		}

		setSubmitting(true);

		try {
			const res = await fetch("/api/feedback", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					type,
					description: description.trim(),
					reporterEmail: email.trim() || undefined,
					pageUrl: window.location.href,
					userAgent: navigator.userAgent,
					honeypot: "",
				}),
			});

			if (!res.ok) {
				const data = await res.json().catch(() => null);
				setError(data?.error ?? "Er ging iets mis. Probeer het later opnieuw.");
				return;
			}

			setSuccess(true);
		} catch {
			setError("Kan geen verbinding maken. Controleer je internetverbinding.");
		} finally {
			setSubmitting(false);
		}
	}

	// On mobile with bottom nav (public pages): 56px nav + safe-area + 12px = ~80px
	// On mobile without bottom nav (profile pages): 16px
	// On desktop (md+): 24px — no bottom nav visible
	// We use a CSS custom property on a wrapper to handle responsive bottom positioning
	// without inline styles fighting Tailwind responsive classes.
	const mobileBottom = hasBottomNav ? 80 : 16;

	if (hidden) return null;

	return (
		<div
			className="feedback-button-wrapper"
			style={
				{
					"--fb-mobile-bottom": `${mobileBottom}px`,
					"--fb-panel-bottom": `${panelBottom}px`,
				} as React.CSSProperties
			}
		>
			{/* Scoped styles using CSS custom properties */}
			<style
				dangerouslySetInnerHTML={{
					__html: `.feedback-button-wrapper .fb-trigger { bottom: var(--fb-mobile-bottom); }
@media (min-width: 768px) { .feedback-button-wrapper .fb-trigger { bottom: 24px; } }
.feedback-button-wrapper .fb-panel { bottom: var(--fb-panel-bottom); }`,
				}}
			/>

			{/* Floating trigger button */}
			<button
				ref={buttonRef}
				type="button"
				onClick={() => {
					if (isOpen) {
						handleClose();
					} else {
						setIsOpen(true);
					}
				}}
				className="fb-trigger fixed right-4 z-40 flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#0C7ABF] px-4 py-2 text-white shadow-lg transition-all hover:bg-[#0a6aa8] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#0C7ABF] focus:ring-offset-2 md:px-4 md:py-2.5"
				aria-label="Feedback geven"
			>
				<svg
					className="h-4 w-4 md:h-5 md:w-5"
					viewBox="0 0 24 24"
					fill="none"
					stroke="currentColor"
					strokeWidth={2}
					strokeLinecap="round"
					strokeLinejoin="round"
					aria-hidden="true"
				>
					<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
				</svg>
				<span className="text-xs font-medium md:text-sm">Feedback</span>
			</button>

			{/* Slide-up panel */}
			<div
				ref={panelRef}
				className={`fb-panel fixed right-4 z-50 w-[calc(100vw-2rem)] max-w-sm transform rounded-xl border border-gray-200 bg-white shadow-2xl transition-all duration-300 ease-out md:w-96 ${
					isOpen ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-4 opacity-0"
				}`}
			>
				{/* Panel header */}
				<div className="flex items-center justify-between border-b border-gray-100 px-4 py-3">
					<h2 className="text-sm font-semibold text-gray-900">Feedback geven</h2>
					<button
						type="button"
						onClick={handleClose}
						className="flex h-11 w-11 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100 hover:text-gray-700"
						aria-label="Sluiten"
					>
						<svg
							className="h-4 w-4"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<path d="M18 6 6 18M6 6l12 12" />
						</svg>
					</button>
				</div>

				{/* Success state */}
				{success ? (
					<div className="flex flex-col items-center justify-center gap-2 px-4 py-8">
						<svg
							className="h-10 w-10 text-green-500"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							strokeWidth={2}
							strokeLinecap="round"
							strokeLinejoin="round"
							aria-hidden="true"
						>
							<path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
							<polyline points="22 4 12 14.01 9 11.01" />
						</svg>
						<p className="text-sm font-medium text-gray-900">Bedankt voor je feedback!</p>
					</div>
				) : (
					<form onSubmit={handleSubmit} className="space-y-3 px-4 py-3">
						{/* Type selector - segmented toggle */}
						<fieldset>
							<legend className="mb-1.5 text-xs font-medium text-gray-600">Type</legend>
							<div className="flex gap-1 rounded-lg bg-gray-100 p-0.5">
								{TYPE_OPTIONS.map((opt) => (
									<button
										key={opt.value}
										type="button"
										onClick={() => setType(opt.value)}
										className={`flex-1 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
											type === opt.value
												? "bg-white text-gray-900 shadow-sm"
												: "text-gray-500 hover:text-gray-700"
										}`}
									>
										{opt.label}
									</button>
								))}
							</div>
						</fieldset>

						{/* Description textarea */}
						<div>
							<div className="flex items-center justify-between">
								<label htmlFor="fb-description" className="text-xs font-medium text-gray-600">
									Beschrijving
								</label>
								<span className="text-xs text-gray-400">{description.length}/2000</span>
							</div>
							<textarea
								id="fb-description"
								value={description}
								onChange={(e) => setDescription(e.target.value.slice(0, 2000))}
								placeholder="Beschrijf je feedback..."
								required
								rows={3}
								className="mt-1 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
						</div>

						{/* Email input */}
						<div>
							<label htmlFor="fb-email" className="text-xs font-medium text-gray-600">
								E-mailadres (optioneel)
							</label>
							<input
								type="email"
								id="fb-email"
								value={email}
								onChange={(e) => setEmail(e.target.value)}
								placeholder="E-mailadres (optioneel, voor reactie)"
								className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
							/>
						</div>

						{/* Honeypot field — hidden from real users */}
						<div className="absolute -left-[9999px] h-0 w-0 overflow-hidden" aria-hidden="true">
							<label htmlFor="fb-hp">
								Laat dit veld leeg
								<input type="text" id="fb-hp" name="honeypot" tabIndex={-1} autoComplete="off" />
							</label>
						</div>

						{/* Error message */}
						{error && (
							<p className="rounded-md bg-red-50 px-3 py-2 text-xs text-red-700" role="alert">
								{error}
							</p>
						)}

						{/* Submit button */}
						<button
							type="submit"
							disabled={submitting}
							className="w-full rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#0a6aa8] focus:outline-none focus:ring-2 focus:ring-[#0C7ABF] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
						>
							{submitting ? "Versturen..." : "Versturen"}
						</button>
					</form>
				)}
			</div>
		</div>
	);
}
