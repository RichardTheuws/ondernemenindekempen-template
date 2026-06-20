"use client";

import type { ForumCategory, OnboardingStateResponse, OnboardingStep } from "@/lib/community/types";
import { ONBOARDING_STEPS, ONBOARDING_STEP_LABELS } from "@/lib/community/types";
import Link from "next/link";
import { useEffect, useState } from "react";

/**
 * 5-stappen onboarding-wizard.
 *
 * Steps (per types.ts ONBOARDING_STEPS):
 *   1. ken_ons           — welkom + 30s uitleg
 *   2. profiel_aanvullen — profiel-gap-check + fix-links
 *   3. subscribe         — aanbevolen categorieën aanvinken
 *   4. eerste_post       — prompt om eerste thread te starten
 *   5. klaar             — celebratie + link naar /community
 *
 * Server: GET /api/community/onboarding-state, POST advance.
 * Skip-knop op elke stap → lifecycle=`skipped`.
 */
export default function OnboardingWizard() {
	const [state, setState] = useState<OnboardingStateResponse | null>(null);
	const [busy, setBusy] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [selectedCats, setSelectedCats] = useState<Set<number>>(new Set());

	useEffect(() => {
		let mounted = true;
		(async () => {
			try {
				const res = await fetch("/api/community/onboarding-state");
				if (!res.ok) return;
				const data = (await res.json()) as OnboardingStateResponse;
				if (!mounted) return;
				setState(data);
				if (data.recommendedCategories) {
					setSelectedCats(new Set(data.recommendedCategories.map((c) => c.id)));
				}
			} catch {
				// ignore
			}
		})();
		return () => {
			mounted = false;
		};
	}, []);

	const step = state?.state.step ?? "ken_ons";
	const stepIndex = ONBOARDING_STEPS.indexOf(step);
	const progress = ((stepIndex + 1) / ONBOARDING_STEPS.length) * 100;

	async function advance(payload?: Record<string, unknown>) {
		setBusy(true);
		setError(null);
		try {
			const res = await fetch("/api/community/onboarding-state/advance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ step, payload: payload ?? {} }),
			});
			if (!res.ok) {
				setError("Er ging iets mis.");
				return;
			}
			const data = (await res.json()) as {
				state: OnboardingStateResponse["state"];
				nextStep: OnboardingStep | null;
			};
			if (state) {
				setState({
					...state,
					state: data.state,
				});
			}
		} catch {
			setError("Er ging iets mis. Controleer je verbinding.");
		} finally {
			setBusy(false);
		}
	}

	async function skipAll() {
		setBusy(true);
		try {
			await fetch("/api/community/onboarding-state/advance", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ skip: true }),
			});
			window.location.href = "/community";
		} finally {
			setBusy(false);
		}
	}

	if (!state) {
		return (
			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<p className="text-sm text-gray-500">Onboarding laadt…</p>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-2xl">
			<div className="mb-4 flex items-center justify-between text-xs text-gray-500">
				<span>
					Stap {stepIndex + 1} van {ONBOARDING_STEPS.length} — {ONBOARDING_STEP_LABELS[step]}
				</span>
				<button
					type="button"
					onClick={skipAll}
					disabled={busy}
					className="text-gray-500 underline hover:text-gray-700"
				>
					Overslaan
				</button>
			</div>
			<div className="mb-6 h-1.5 w-full rounded-full bg-gray-200" aria-hidden="true">
				<div
					className="h-1.5 rounded-full bg-[#0C7ABF] transition-all"
					style={{ width: `${progress}%` }}
				/>
			</div>
			<span
				className="sr-only"
				aria-live="polite"
			>{`Stap ${stepIndex + 1} van ${ONBOARDING_STEPS.length}`}</span>

			<div className="rounded-lg border border-gray-200 bg-white p-6">
				{step === "ken_ons" ? <StepWelcome onNext={() => advance()} busy={busy} /> : null}
				{step === "profiel_aanvullen" ? (
					<StepProfile
						completeness={state.profileCompleteness}
						onNext={() => advance({ updated: true })}
						busy={busy}
					/>
				) : null}
				{step === "subscribe" ? (
					<StepSubscribe
						recommended={state.recommendedCategories ?? []}
						selected={selectedCats}
						onToggle={(id) => {
							const next = new Set(selectedCats);
							if (next.has(id)) next.delete(id);
							else next.add(id);
							setSelectedCats(next);
						}}
						onNext={() => advance({ categoryIds: [...selectedCats] })}
						busy={busy}
					/>
				) : null}
				{step === "eerste_post" ? <StepFirstPost onNext={() => advance()} busy={busy} /> : null}
				{step === "klaar" ? <StepDone /> : null}
			</div>

			{error ? (
				<p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
					{error}
				</p>
			) : null}
		</div>
	);
}

function StepWelcome({ onNext, busy }: { onNext: () => void; busy: boolean }) {
	return (
		<>
			<h2 className="text-xl font-bold text-gray-900">Welkom in de community</h2>
			<p className="mt-2 text-sm text-gray-700">
				Ondernemen in de Kempen is een gratis, non-profit ruimte voor geclaimde ondernemers. Je kunt
				onderling sparren, vragen stellen en kennis delen. Geen reclame, geen commissie.
			</p>
			<p className="mt-2 text-sm text-gray-700">
				In 4 korte stappen zetten we je hier klaar: je profiel nalopen, categorieën kiezen,
				meldingen instellen en je eerste bericht plaatsen.
			</p>
			<button
				type="button"
				onClick={onNext}
				disabled={busy}
				className="mt-4 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
			>
				Verder →
			</button>
		</>
	);
}

function StepProfile({
	completeness,
	onNext,
	busy,
}: {
	completeness?: {
		percentage: number;
		gaps: Array<{ field: string; label: string; fixUrl: string }>;
	};
	onNext: () => void;
	busy: boolean;
}) {
	const pct = completeness?.percentage ?? 0;
	return (
		<>
			<h2 className="text-xl font-bold text-gray-900">Je profiel is {pct}% compleet</h2>
			<p className="mt-2 text-sm text-gray-700">
				Ondernemers met een volledig profiel krijgen gemiddeld 3× meer contact. Los deze gaps op:
			</p>
			{completeness?.gaps.length ? (
				<ul className="mt-3 space-y-2">
					{completeness.gaps.map((g) => (
						<li
							key={g.field}
							className="flex items-center justify-between rounded-md border border-gray-200 px-3 py-2"
						>
							<span className="text-sm text-gray-700">{g.label}</span>
							<Link href={g.fixUrl} className="text-sm font-medium text-[#0C7ABF] underline">
								Naar profiel
							</Link>
						</li>
					))}
				</ul>
			) : (
				<p className="mt-3 text-sm text-emerald-700">Goed bezig — je profiel is compleet genoeg.</p>
			)}
			<button
				type="button"
				onClick={onNext}
				disabled={busy}
				className="mt-4 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
			>
				Verder →
			</button>
		</>
	);
}

function StepSubscribe({
	recommended,
	selected,
	onToggle,
	onNext,
	busy,
}: {
	recommended: ForumCategory[];
	selected: Set<number>;
	onToggle: (id: number) => void;
	onNext: () => void;
	busy: boolean;
}) {
	return (
		<>
			<h2 className="text-xl font-bold text-gray-900">Kies categorieën om te volgen</h2>
			<p className="mt-2 text-sm text-gray-700">
				We stellen een paar categorieën voor op basis van andere Kempische bedrijven. Vink aan wat
				bij jou past — later aanpassen kan altijd.
			</p>
			{recommended.length === 0 ? (
				<p className="mt-3 text-sm text-gray-500">Nog geen aanbevelingen beschikbaar.</p>
			) : (
				<ul className="mt-3 space-y-2">
					{recommended.map((c) => (
						<li key={c.id}>
							<label className="flex items-center gap-3 rounded-md border border-gray-200 px-3 py-2 cursor-pointer hover:bg-gray-50 has-[:checked]:border-[#0C7ABF] has-[:checked]:bg-blue-50/50">
								<input
									type="checkbox"
									checked={selected.has(c.id)}
									onChange={() => onToggle(c.id)}
									className="h-4 w-4 border-gray-300 text-[#0C7ABF] focus:ring-[#0C7ABF]"
								/>
								<span className="text-sm text-gray-800">{c.name}</span>
							</label>
						</li>
					))}
				</ul>
			)}
			<button
				type="button"
				onClick={onNext}
				disabled={busy}
				className="mt-4 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
			>
				Verder →
			</button>
		</>
	);
}

function StepFirstPost({ onNext, busy }: { onNext: () => void; busy: boolean }) {
	return (
		<>
			<h2 className="text-xl font-bold text-gray-900">Stel je voor (optioneel)</h2>
			<p className="mt-2 text-sm text-gray-700">
				Een korte introductie werkt vaak beter dan een profielpagina. Wie ben je, waar zit je, en
				waar loop je op dit moment tegenaan? Je kunt dit altijd later doen.
			</p>
			<div className="mt-4 flex flex-wrap gap-3">
				<Link
					href="/community/algemeen/nieuw"
					className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
				>
					Plaats eerste bericht
				</Link>
				<button
					type="button"
					onClick={onNext}
					disabled={busy}
					className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
				>
					Sla over
				</button>
			</div>
		</>
	);
}

function StepDone() {
	return (
		<>
			<h2 className="text-xl font-bold text-gray-900">Je bent er klaar voor</h2>
			<p className="mt-2 text-sm text-gray-700">
				Dank je wel voor het doorlopen van de onboarding. Je kunt altijd terug naar je voorkeuren
				via Mijn abonnementen.
			</p>
			<Link
				href="/community"
				className="mt-4 inline-block rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3]"
			>
				Naar Community →
			</Link>
		</>
	);
}
