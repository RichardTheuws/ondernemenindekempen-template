// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReportModal from "./ReportModal";

// jsdom lacks HTMLDialogElement methods; polyfill minimally for tests.
beforeEach(() => {
	if (!(HTMLDialogElement.prototype as unknown as { showModal?: () => void }).showModal) {
		// biome-ignore lint/suspicious/noExplicitAny: polyfill for jsdom
		(HTMLDialogElement.prototype as any).showModal = function () {
			this.open = true;
		};
		// biome-ignore lint/suspicious/noExplicitAny: polyfill for jsdom
		(HTMLDialogElement.prototype as any).close = function () {
			this.open = false;
		};
	}
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => ({
			ok: true,
			json: async () => ({ ok: true, reportId: 7, targetWentUnderReview: false }),
		})),
	);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("ReportModal flow", () => {
	it("shows all report reasons (brief-04 §4.11 says 9)", () => {
		render(<ReportModal targetType="thread" targetId={10} isOpen={true} onClose={() => {}} />);
		// Radio inputs → 9 choices
		const radios = screen.getAllByRole("radio");
		expect(radios.length).toBe(9);
	});

	it("prevents submit when no reason is selected", async () => {
		render(<ReportModal targetType="thread" targetId={10} isOpen={true} onClose={() => {}} />);
		const submitBtn = screen.getByRole("button", { name: /Meld/i });
		// Button is disabled when no reason is chosen
		expect(submitBtn.hasAttribute("disabled")).toBe(true);
		expect(globalThis.fetch).not.toHaveBeenCalled();
	});

	it("requires details when reason=other", async () => {
		render(<ReportModal targetType="thread" targetId={10} isOpen={true} onClose={() => {}} />);
		const otherRadio = screen.getByDisplayValue("other");
		fireEvent.click(otherRadio);
		const submitBtn = screen.getByRole("button", { name: /Meld/i });
		fireEvent.click(submitBtn);
		await waitFor(() => {
			expect(screen.getByRole("alert")).toBeTruthy();
		});
		expect((globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls.length).toBe(0);
	});

	it("submits with correct payload when reason is valid", async () => {
		render(<ReportModal targetType="comment" targetId={55} isOpen={true} onClose={() => {}} />);
		const spamRadio = screen.getByDisplayValue("spam");
		fireEvent.click(spamRadio);
		const submitBtn = screen.getByRole("button", { name: /^Meld$/i });
		fireEvent.click(submitBtn);
		await waitFor(() => {
			expect(globalThis.fetch as ReturnType<typeof vi.fn>).toHaveBeenCalled();
		});
		const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
		expect(call[0]).toBe("/api/community/reports");
		const body = JSON.parse(call[1].body);
		expect(body.targetType).toBe("comment");
		expect(body.targetId).toBe(55);
		expect(body.reason).toBe("spam");
		// ALTCHA-stub present
		expect(body.altchaSolution).toBe("stub");
	});
});
