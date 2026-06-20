/**
 * Pure state logic for the survey wizard, extracted so we can unit-test
 * without mounting React. The component owns React state but delegates
 * all decision-making to these helpers.
 */

import type { AnswerValue, SurveyAnswers, SurveyQuestion } from "./survey-types";

export interface WizardState {
	stepIndex: number; // 0..questions.length (last index = review/thanks)
	answers: SurveyAnswers;
}

export function initialWizardState(): WizardState {
	return { stepIndex: 0, answers: {} };
}

/**
 * Returns true if a given answer satisfies the "required" rule for its
 * question. Skipped answers are never valid for required questions.
 */
export function isAnswerValid(question: SurveyQuestion, answer: AnswerValue | undefined): boolean {
	if (!answer) return !question.required;
	if (answer.type === "skipped") return !question.required;

	switch (answer.type) {
		case "single_choice":
			return answer.value.length > 0;
		case "multi_choice":
			return answer.value.length > 0;
		case "ranking":
			return answer.value.length > 0;
		case "likert":
			return answer.value >= 1 && answer.value <= 5;
		case "open_text":
			return question.required ? answer.value.trim().length > 0 : true;
		case "email": {
			if (!answer.value) return !question.required;
			if (!question.emailValidated) return true;
			// RFC-ish sanity check; server does final validation.
			return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(answer.value);
		}
		default:
			return false;
	}
}

/**
 * Step forward if allowed. Returns the new state. If the current answer is
 * invalid, returns the current state unchanged (UI can surface a message).
 */
export function nextStep(
	state: WizardState,
	questions: SurveyQuestion[],
): { state: WizardState; blocked: boolean } {
	const question = questions[state.stepIndex];
	if (question) {
		const ok = isAnswerValid(question, state.answers[question.key]);
		if (!ok) return { state, blocked: true };
	}
	const max = questions.length;
	const next = Math.min(state.stepIndex + 1, max);
	return { state: { ...state, stepIndex: next }, blocked: false };
}

export function previousStep(state: WizardState): WizardState {
	return { ...state, stepIndex: Math.max(0, state.stepIndex - 1) };
}

/**
 * Record an answer for a question. Returns a new state.
 */
export function setAnswer(state: WizardState, key: string, answer: AnswerValue): WizardState {
	return { ...state, answers: { ...state.answers, [key]: answer } };
}

/**
 * Skip the current question — only allowed if the question is not required.
 * Returns the new state, or the original if skipping is not permitted.
 */
export function skipCurrent(
	state: WizardState,
	questions: SurveyQuestion[],
): { state: WizardState; allowed: boolean } {
	const question = questions[state.stepIndex];
	if (!question) return { state, allowed: false };
	if (question.required) return { state, allowed: false };
	const answered = setAnswer(state, question.key, { type: "skipped" });
	return { state: { ...answered, stepIndex: answered.stepIndex + 1 }, allowed: true };
}

/**
 * Toggle a selection for multi_choice / ranking questions, respecting maxChoices.
 * For `ranking`, append/remove preserves order (click = pick next slot).
 */
export function toggleChoice(current: string[], key: string, maxChoices?: number): string[] {
	if (current.includes(key)) {
		return current.filter((k) => k !== key);
	}
	if (maxChoices && current.length >= maxChoices) {
		return current; // ignore — user must unselect first
	}
	return [...current, key];
}

/**
 * Progress fraction 0..1 for the progress bar.
 * Step N+1 (review) counts as 100%.
 */
export function progress(state: WizardState, questions: SurveyQuestion[]): number {
	if (questions.length === 0) return 1;
	return Math.min(1, state.stepIndex / questions.length);
}
