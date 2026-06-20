import { describe, expect, it } from "vitest";
import type { SurveyQuestion } from "./survey-types";
import {
	initialWizardState,
	isAnswerValid,
	nextStep,
	previousStep,
	progress,
	setAnswer,
	skipCurrent,
	toggleChoice,
} from "./survey-wizard";

const singleChoice: SurveyQuestion = {
	key: "role",
	type: "single_choice",
	title: "Role?",
	required: true,
	options: [
		{ key: "a", label: "A" },
		{ key: "b", label: "B" },
	],
};

const optionalOpen: SurveyQuestion = {
	key: "miss",
	type: "open_text",
	title: "Wat mis je?",
	required: false,
	maxChars: 200,
};

const multiRanked: SurveyQuestion = {
	key: "top3",
	type: "ranking",
	title: "Top 3?",
	required: true,
	maxChoices: 3,
	options: [
		{ key: "a", label: "A" },
		{ key: "b", label: "B" },
		{ key: "c", label: "C" },
		{ key: "d", label: "D" },
	],
};

describe("survey wizard state", () => {
	it("starts at step 0 with no answers", () => {
		const s = initialWizardState();
		expect(s.stepIndex).toBe(0);
		expect(s.answers).toEqual({});
	});

	it("blocks next when required question has no answer", () => {
		const s = initialWizardState();
		const result = nextStep(s, [singleChoice]);
		expect(result.blocked).toBe(true);
		expect(result.state.stepIndex).toBe(0);
	});

	it("advances next once a required question is answered", () => {
		const a = setAnswer(initialWizardState(), "role", {
			type: "single_choice",
			value: "a",
		});
		const result = nextStep(a, [singleChoice, optionalOpen]);
		expect(result.blocked).toBe(false);
		expect(result.state.stepIndex).toBe(1);
	});

	it("allows back without going below zero", () => {
		const s = initialWizardState();
		expect(previousStep(s).stepIndex).toBe(0);
		const advanced = { stepIndex: 2, answers: {} };
		expect(previousStep(advanced).stepIndex).toBe(1);
	});

	it("skip works only on optional questions", () => {
		const onRequired = skipCurrent(initialWizardState(), [singleChoice]);
		expect(onRequired.allowed).toBe(false);
		const onOptional = skipCurrent(initialWizardState(), [optionalOpen]);
		expect(onOptional.allowed).toBe(true);
		expect(onOptional.state.stepIndex).toBe(1);
		expect(onOptional.state.answers.miss).toEqual({ type: "skipped" });
	});
});

describe("isAnswerValid", () => {
	it("accepts skipped answers only for optional questions", () => {
		expect(isAnswerValid(optionalOpen, { type: "skipped" })).toBe(true);
		expect(isAnswerValid(singleChoice, { type: "skipped" })).toBe(false);
	});

	it("validates emails when emailValidated is set", () => {
		const q: SurveyQuestion = {
			key: "email",
			type: "email",
			title: "E-mail",
			required: true,
			emailValidated: true,
		};
		expect(isAnswerValid(q, { type: "email", value: "no" })).toBe(false);
		expect(isAnswerValid(q, { type: "email", value: "a@b.nl" })).toBe(true);
	});
});

describe("toggleChoice", () => {
	it("adds a selection", () => {
		expect(toggleChoice([], "a")).toEqual(["a"]);
	});

	it("removes an existing selection preserving order", () => {
		expect(toggleChoice(["a", "b", "c"], "b")).toEqual(["a", "c"]);
	});

	it("respects maxChoices and silently drops additions above the cap", () => {
		expect(toggleChoice(["a", "b", "c"], "d", 3)).toEqual(["a", "b", "c"]);
	});
});

describe("progress", () => {
	it("reaches 1 after the last question", () => {
		const qs = [singleChoice, multiRanked, optionalOpen];
		expect(progress({ stepIndex: 0, answers: {} }, qs)).toBe(0);
		expect(progress({ stepIndex: qs.length, answers: {} }, qs)).toBe(1);
	});

	it("is 1 when there are no questions", () => {
		expect(progress(initialWizardState(), [])).toBe(1);
	});
});
