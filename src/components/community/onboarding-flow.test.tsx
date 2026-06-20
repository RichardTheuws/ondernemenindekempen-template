// @vitest-environment jsdom
import {
	ONBOARDING_STEPS,
	ONBOARDING_STEP_LABELS,
	nextOnboardingStep,
} from "@/lib/community/types";
import { describe, expect, it } from "vitest";

/**
 * Onboarding flow contract-tests. De UI (wizard-client) consumeert
 * `nextOnboardingStep` + `ONBOARDING_STEPS` om lineair door de stepper te
 * bewegen. Deze tests pinnen de stapvolgorde vast.
 */

describe("Onboarding stepper contract", () => {
	it("has exactly 5 steps in the brief-04 order", () => {
		expect(ONBOARDING_STEPS).toEqual([
			"ken_ons",
			"profiel_aanvullen",
			"subscribe",
			"eerste_post",
			"klaar",
		]);
	});

	it("labels each step in Dutch", () => {
		for (const step of ONBOARDING_STEPS) {
			expect(ONBOARDING_STEP_LABELS[step]).toBeTruthy();
			expect(ONBOARDING_STEP_LABELS[step].length).toBeGreaterThan(2);
		}
	});

	it("nextOnboardingStep returns null only on the final step", () => {
		expect(nextOnboardingStep("ken_ons")).toBe("profiel_aanvullen");
		expect(nextOnboardingStep("profiel_aanvullen")).toBe("subscribe");
		expect(nextOnboardingStep("subscribe")).toBe("eerste_post");
		expect(nextOnboardingStep("eerste_post")).toBe("klaar");
		expect(nextOnboardingStep("klaar")).toBeNull();
	});

	it("ONBOARDING_STEP_LABELS has no accidental reliance on non-existent steps", () => {
		// Enforce: label-keys are a subset of the declared step-enum.
		const labelKeys = Object.keys(ONBOARDING_STEP_LABELS);
		for (const key of labelKeys) {
			expect(ONBOARDING_STEPS).toContain(key);
		}
	});
});
