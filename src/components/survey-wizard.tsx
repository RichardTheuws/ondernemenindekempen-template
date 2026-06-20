"use client";

import type {
	AnswerValue,
	Survey,
	SurveyQuestion,
	SurveySubmitResponse,
} from "@/lib/roadmap/survey-types";
import {
	initialWizardState,
	isAnswerValid,
	nextStep,
	previousStep,
	progress,
	setAnswer,
	skipCurrent,
	toggleChoice,
} from "@/lib/roadmap/survey-wizard";
import Link from "next/link";
import { useCallback, useState } from "react";

interface SurveyWizardProps {
	survey: Survey;
}

interface ApiAnswer {
	questionId: number;
	text?: string;
	value?: number;
	options?: number[];
}

interface ApiSubmitBody {
	answers: ApiAnswer[];
	email?: string;
	segments?: Record<string, boolean>;
}

/**
 * Convert the wizard's internal answer-map into the API's array+index shape.
 * Question keys ("q1", "q2", ...) map back to numeric ids, and option keys
 * ("opt0", "opt1", ...) map back to indexes the server validates against
 * `options_json`. Skipped questions are dropped silently.
 *
 * Segments are derived from V1 (rol) + V2 (staat je bedrijf op de site) so
 * the analyse-pipeline can weight responses without the wizard sending raw
 * personal info beyond what the answers already carry.
 */
function buildSubmitPayload(
	answers: Record<string, AnswerValue>,
	questions: SurveyQuestion[],
	followupEmail: string,
): ApiSubmitBody {
	const apiAnswers: ApiAnswer[] = [];
	for (const [key, ans] of Object.entries(answers)) {
		if (ans.type === "skipped") continue;
		const qIdMatch = key.match(/^q(\d+)$/);
		if (!qIdMatch) continue;
		const questionId = Number(qIdMatch[1]);

		if (ans.type === "single_choice") {
			const idx = optionIndex(ans.value);
			if (idx !== null) apiAnswers.push({ questionId, value: idx });
			continue;
		}
		if (ans.type === "multi_choice" || ans.type === "ranking") {
			const indexes = ans.value.map(optionIndex).filter((n): n is number => n !== null);
			apiAnswers.push({ questionId, options: indexes });
			continue;
		}
		if (ans.type === "likert") {
			apiAnswers.push({ questionId, value: ans.value });
			continue;
		}
		if (ans.type === "open_text" || ans.type === "email") {
			if (ans.value.trim().length > 0) apiAnswers.push({ questionId, text: ans.value.trim() });
		}
	}

	const segments = deriveSegments(answers, questions);

	const body: ApiSubmitBody = { answers: apiAnswers };
	if (followupEmail.trim().length > 0) body.email = followupEmail.trim();
	if (Object.keys(segments).length > 0) body.segments = segments;
	return body;
}

/** "opt7" → 7, fallback null if the key isn't an opt-N */
function optionIndex(key: string): number | null {
	const m = key.match(/^opt(\d+)$/);
	return m ? Number(m[1]) : null;
}

/**
 * Derive segment flags from the first two questions:
 *   V1 = rol (single_choice): opt0=ondernemer, opt1=bestuurder, opt2=organisatie, opt3=bezoeker
 *   V2 = bedrijf op site (single_choice): opt0=ja-claimed, opt1=ja-niet-claimed, opt2=nee, opt3=weet-niet
 */
function deriveSegments(
	answers: Record<string, AnswerValue>,
	questions: SurveyQuestion[],
): Record<string, boolean> {
	const segments: Record<string, boolean> = {};
	const v1Key = questions[0]?.key;
	const v2Key = questions[1]?.key;

	if (v1Key) {
		const v1 = answers[v1Key];
		if (v1?.type === "single_choice") {
			const idx = optionIndex(v1.value);
			if (idx === 0) {
				segments.is_entrepreneur = true;
				segments.is_in_region = true;
			} else if (idx === 1) {
				segments.is_association_member = true;
				segments.is_in_region = true;
			}
		}
	}

	if (v2Key) {
		const v2 = answers[v2Key];
		if (v2?.type === "single_choice") {
			const idx = optionIndex(v2.value);
			if (idx === 0) {
				segments.is_on_site = true;
				segments.is_claimed = true;
			} else if (idx === 1) {
				segments.is_on_site = true;
				segments.is_claimed = false;
			} else if (idx === 2) {
				segments.is_on_site = false;
			}
		}
	}

	return segments;
}

type WizardPhase = "question" | "email" | "submitting" | "done" | "error";

export default function SurveyWizard({ survey }: SurveyWizardProps) {
	const [state, setState] = useState(initialWizardState());
	const [phase, setPhase] = useState<WizardPhase>("question");
	const [followupEmail, setFollowupEmail] = useState("");
	const [errorMsg, setErrorMsg] = useState<string | null>(null);
	const [blockedMessage, setBlockedMessage] = useState<string | null>(null);

	const { stepIndex, answers } = state;
	const questions = survey.questions;
	const currentQuestion: SurveyQuestion | undefined = questions[stepIndex];
	const isLastQuestion = stepIndex >= questions.length - 1;
	const progressFraction = progress(state, questions);

	const onAnswer = useCallback((key: string, value: AnswerValue) => {
		setBlockedMessage(null);
		setState((prev) => setAnswer(prev, key, value));
	}, []);

	const onNext = useCallback(() => {
		const { state: nextState, blocked } = nextStep(state, questions);
		if (blocked) {
			setBlockedMessage("Beantwoord deze verplichte vraag om verder te kunnen.");
			return;
		}
		setBlockedMessage(null);
		setState(nextState);
		if (nextState.stepIndex >= questions.length) setPhase("email");
	}, [state, questions]);

	const onBack = useCallback(() => {
		setBlockedMessage(null);
		setState((prev) => previousStep(prev));
	}, []);

	const onSkip = useCallback(() => {
		const { state: nextState, allowed } = skipCurrent(state, questions);
		if (!allowed) return;
		setBlockedMessage(null);
		setState(nextState);
		if (nextState.stepIndex >= questions.length) setPhase("email");
	}, [state, questions]);

	const onSubmit = useCallback(async () => {
		setPhase("submitting");
		setErrorMsg(null);
		try {
			const payload = buildSubmitPayload(answers, questions, followupEmail);
			const res = await fetch(`/api/surveys/${encodeURIComponent(survey.slug)}/submit`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(payload),
			});
			if (!res.ok) throw new Error(`status ${res.status}`);
			(await res.json()) as SurveySubmitResponse;
			setPhase("done");
		} catch {
			setErrorMsg("Verzenden lukte niet. Probeer het opnieuw of neem contact op via /contact.");
			setPhase("error");
		}
	}, [survey.slug, answers, questions, followupEmail]);

	// --------------------------------------------------------------------
	// Done / error screens
	// --------------------------------------------------------------------

	if (phase === "done") {
		return (
			<div className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-8 text-center shadow-sm">
				<h2 className="font-semibold text-[#1A202C] text-xl">Bedankt!</h2>
				<p className="mt-2 text-gray-700">
					Je antwoorden zijn opgeslagen en gaan direct in de roadmap-weging. Benieuwd wat er nu
					bovenaan staat?
				</p>
				<div className="mt-4 flex flex-wrap justify-center gap-3">
					<Link
						href="/roadmap"
						className="inline-flex items-center gap-1 rounded-full bg-[#0C7ABF] px-4 py-1.5 font-medium text-sm text-white hover:bg-[#0a6aa3]"
					>
						Naar de roadmap <span aria-hidden="true">→</span>
					</Link>
					<Link
						href="/"
						className="inline-flex items-center gap-1 rounded-full border border-gray-300 bg-white px-4 py-1.5 font-medium text-gray-700 text-sm hover:bg-gray-50"
					>
						Terug naar home
					</Link>
				</div>
			</div>
		);
	}

	if (phase === "error") {
		return (
			<div className="rounded-lg border border-red-200 bg-red-50 p-6">
				<p className="font-medium text-red-800 text-sm">{errorMsg}</p>
				<button
					type="button"
					onClick={onSubmit}
					className="mt-3 rounded-full bg-[#0C7ABF] px-4 py-1.5 font-medium text-sm text-white hover:bg-[#0a6aa3]"
				>
					Opnieuw proberen
				</button>
			</div>
		);
	}

	// --------------------------------------------------------------------
	// Email-followup screen
	// --------------------------------------------------------------------

	if (phase === "submitting") {
		return (
			<div className="rounded-lg border border-gray-200 bg-white p-6 text-center shadow-sm">
				<p className="text-gray-600 text-sm">Versturen...</p>
			</div>
		);
	}

	if (phase === "email") {
		return (
			<div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
				<p className="text-gray-500 text-xs">Laatste stap</p>
				<h2 className="mt-1 font-semibold text-[#1A202C] text-lg">
					Wil je mail als we iets doen met je feedback?
				</h2>
				<p className="mt-2 text-gray-700 text-sm">
					Optioneel. Max één mail per kwartaal, losstaand van de nieuwsbrief.
				</p>
				<input
					type="email"
					value={followupEmail}
					onChange={(e) => setFollowupEmail(e.target.value)}
					placeholder="jouw@emailadres.nl"
					className="mt-4 w-full rounded-lg border border-gray-200 px-3 py-2 text-gray-900 text-sm focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
				/>
				<div className="mt-4 flex flex-wrap gap-3">
					<button
						type="button"
						onClick={onSubmit}
						className="rounded-full bg-[#0C7ABF] px-4 py-1.5 font-medium text-sm text-white hover:bg-[#0a6aa3]"
					>
						Versturen
					</button>
					<button
						type="button"
						onClick={() => {
							setFollowupEmail("");
							void onSubmit();
						}}
						className="rounded-full border border-gray-300 bg-white px-4 py-1.5 font-medium text-gray-700 text-sm hover:bg-gray-50"
					>
						Zonder mailen versturen
					</button>
					<button
						type="button"
						onClick={() => setPhase("question")}
						className="font-medium text-gray-500 text-sm hover:text-gray-700"
					>
						Terug naar vragen
					</button>
				</div>
			</div>
		);
	}

	// --------------------------------------------------------------------
	// Question phase
	// --------------------------------------------------------------------

	if (!currentQuestion) {
		// Safety net — should not happen because stepIndex clamps.
		return null;
	}

	const totalSteps = questions.length;
	const humanStep = Math.min(totalSteps, stepIndex + 1);
	const answer = answers[currentQuestion.key];
	const canGoNext = isAnswerValid(currentQuestion, answer);

	return (
		<div>
			{/* Progress */}
			<div className="mb-6">
				<div className="flex items-center justify-between text-gray-500 text-xs">
					<span>
						Vraag {humanStep} / {totalSteps}
					</span>
					<span>{Math.round(progressFraction * 100)}%</span>
				</div>
				<div className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100">
					<div
						className="h-full bg-[#0C7ABF] transition-all"
						style={{ width: `${Math.round(progressFraction * 100)}%` }}
					/>
				</div>
			</div>

			<div className="rounded-lg border border-gray-200 bg-white p-6 shadow-sm">
				<h2 className="font-semibold text-[#1A202C] text-lg">{currentQuestion.title}</h2>
				{currentQuestion.description ? (
					<p className="mt-1 text-gray-600 text-sm">{currentQuestion.description}</p>
				) : null}
				{!currentQuestion.required ? (
					<p className="mt-1 text-gray-400 text-xs">Optioneel — overslaan mag.</p>
				) : null}

				<div className="mt-4">
					<QuestionRenderer
						question={currentQuestion}
						answer={answer}
						onAnswer={(value) => onAnswer(currentQuestion.key, value)}
					/>
				</div>

				{blockedMessage ? (
					<p className="mt-3 rounded-md bg-red-50 px-3 py-2 text-red-700 text-xs" role="alert">
						{blockedMessage}
					</p>
				) : null}
			</div>

			{/* Controls */}
			<div className="mt-4 flex flex-wrap items-center justify-between gap-3">
				<button
					type="button"
					onClick={onBack}
					disabled={stepIndex === 0}
					className="rounded-full border border-gray-300 bg-white px-4 py-1.5 font-medium text-gray-700 text-sm hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
				>
					Terug
				</button>
				<div className="flex gap-2">
					{!currentQuestion.required ? (
						<button
							type="button"
							onClick={onSkip}
							className="font-medium text-gray-500 text-sm hover:text-gray-700"
						>
							Overslaan
						</button>
					) : null}
					<button
						type="button"
						onClick={onNext}
						disabled={!canGoNext}
						className="rounded-full bg-[#0C7ABF] px-4 py-1.5 font-medium text-sm text-white hover:bg-[#0a6aa3] disabled:cursor-not-allowed disabled:opacity-50"
					>
						{isLastQuestion ? "Klaar" : "Volgende"}
					</button>
				</div>
			</div>
		</div>
	);
}

// ----- Per-type renderers --------------------------------------------------

function QuestionRenderer({
	question,
	answer,
	onAnswer,
}: {
	question: SurveyQuestion;
	answer: AnswerValue | undefined;
	onAnswer: (value: AnswerValue) => void;
}) {
	switch (question.type) {
		case "single_choice":
			return (
				<ul className="space-y-2">
					{(question.options ?? []).map((opt) => {
						const selected = answer?.type === "single_choice" && answer.value === opt.key;
						return (
							<li key={opt.key}>
								<button
									type="button"
									onClick={() => onAnswer({ type: "single_choice", value: opt.key })}
									className={`w-full rounded-lg border px-4 py-2 text-left text-sm transition-all ${
										selected
											? "border-[#0C7ABF] bg-[#0C7ABF]/10 text-[#1A202C]"
											: "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
									}`}
								>
									<span className="font-medium">{opt.label}</span>
									{opt.help ? (
										<span className="mt-0.5 block text-gray-500 text-xs">{opt.help}</span>
									) : null}
								</button>
							</li>
						);
					})}
				</ul>
			);

		case "multi_choice": {
			const selected = answer?.type === "multi_choice" ? answer.value : ([] as string[]);
			return (
				<ul className="space-y-2">
					{question.maxChoices ? (
						<p className="text-gray-500 text-xs">Max {question.maxChoices} selecteren.</p>
					) : null}
					{(question.options ?? []).map((opt) => {
						const isOn = selected.includes(opt.key);
						return (
							<li key={opt.key}>
								<button
									type="button"
									onClick={() =>
										onAnswer({
											type: "multi_choice",
											value: toggleChoice(selected, opt.key, question.maxChoices),
										})
									}
									aria-pressed={isOn}
									className={`w-full rounded-lg border px-4 py-2 text-left text-sm transition-all ${
										isOn
											? "border-[#0C7ABF] bg-[#0C7ABF]/10 text-[#1A202C]"
											: "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
									}`}
								>
									<span className="flex items-center justify-between">
										<span className="font-medium">{opt.label}</span>
										{isOn ? <span aria-hidden="true">✓</span> : null}
									</span>
									{opt.help ? (
										<span className="mt-0.5 block text-gray-500 text-xs">{opt.help}</span>
									) : null}
								</button>
							</li>
						);
					})}
				</ul>
			);
		}

		case "ranking": {
			const selected = answer?.type === "ranking" ? answer.value : ([] as string[]);
			const max = question.maxChoices ?? 3;
			return (
				<div>
					<p className="text-gray-500 text-xs">
						Klik in volgorde van belangrijkheid. Je kiest er max {max}.
					</p>
					<ul className="mt-2 space-y-2">
						{(question.options ?? []).map((opt) => {
							const pos = selected.indexOf(opt.key);
							const isOn = pos !== -1;
							return (
								<li key={opt.key}>
									<button
										type="button"
										onClick={() =>
											onAnswer({
												type: "ranking",
												value: toggleChoice(selected, opt.key, max),
											})
										}
										className={`w-full rounded-lg border px-4 py-2 text-left text-sm transition-all ${
											isOn
												? "border-[#0C7ABF] bg-[#0C7ABF]/10 text-[#1A202C]"
												: "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
										}`}
									>
										<span className="flex items-center gap-3">
											<span
												className={`inline-flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs ${
													isOn ? "bg-[#0C7ABF] text-white" : "border border-gray-300 text-gray-500"
												}`}
											>
												{isOn ? pos + 1 : ""}
											</span>
											<span className="flex-1 font-medium">{opt.label}</span>
										</span>
									</button>
								</li>
							);
						})}
					</ul>
				</div>
			);
		}

		case "likert": {
			const labels = question.likertLabels ?? [
				"Helemaal niet tevreden",
				"Niet zo tevreden",
				"Neutraal",
				"Tevreden",
				"Zeer tevreden",
			];
			const value = answer?.type === "likert" ? answer.value : 0;
			return (
				<div className="flex flex-wrap gap-2">
					{labels.map((label, idx) => {
						const nr = idx + 1;
						const selected = value === nr;
						return (
							<button
								key={label}
								type="button"
								onClick={() => onAnswer({ type: "likert", value: nr })}
								className={`flex-1 rounded-lg border px-3 py-3 text-center text-sm transition-all ${
									selected
										? "border-[#0C7ABF] bg-[#0C7ABF]/10 text-[#1A202C]"
										: "border-gray-200 bg-white text-gray-700 hover:border-gray-300"
								}`}
							>
								<span className="block font-semibold text-lg">{nr}</span>
								<span className="mt-0.5 block text-[10px] text-gray-500 leading-tight">
									{label}
								</span>
							</button>
						);
					})}
				</div>
			);
		}

		case "open_text": {
			const value = answer?.type === "open_text" ? answer.value : "";
			const max = question.maxChars ?? 1000;
			return (
				<div>
					<textarea
						value={value}
						onChange={(e) => onAnswer({ type: "open_text", value: e.target.value.slice(0, max) })}
						rows={4}
						className="w-full rounded-lg border border-gray-200 px-3 py-2 text-gray-900 text-sm focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
					/>
					<p className="mt-1 text-right text-gray-400 text-xs">
						{value.length}/{max}
					</p>
				</div>
			);
		}

		case "email": {
			const value = answer?.type === "email" ? answer.value : "";
			return (
				<input
					type="email"
					value={value}
					onChange={(e) => onAnswer({ type: "email", value: e.target.value })}
					placeholder="jouw@emailadres.nl"
					className="w-full rounded-lg border border-gray-200 px-3 py-2 text-gray-900 text-sm focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
				/>
			);
		}

		default:
			return null;
	}
}
