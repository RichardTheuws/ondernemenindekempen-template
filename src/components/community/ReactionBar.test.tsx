// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ReactionBar from "./ReactionBar";

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

beforeEach(() => {
	// Stub fetch with a success response by default.
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => ({
			ok: true,
			json: async () => ({ ok: true, active: true, counts: { interesse: 1 } }),
		})),
	);
});

describe("ReactionBar", () => {
	it("renders all 6 emoji buttons", () => {
		render(
			<ReactionBar targetType="thread" targetId={42} initialCounts={{}} initialMyReactions={[]} />,
		);
		// Each emoji button has aria-label "Reageer met <label>…"
		const buttons = screen.getAllByRole("button");
		expect(buttons.length).toBe(6);
	});

	it("shows count when initialCounts has a value", () => {
		render(
			<ReactionBar
				targetType="thread"
				targetId={42}
				initialCounts={{ interesse: 3 }}
				initialMyReactions={[]}
			/>,
		);
		expect(screen.getByText("3")).toBeTruthy();
	});

	it("marks an emoji active (aria-pressed=true) if user already reacted", () => {
		render(
			<ReactionBar
				targetType="thread"
				targetId={42}
				initialCounts={{ tip: 1 }}
				initialMyReactions={["tip"]}
			/>,
		);
		const tipButton = screen.getByRole("button", { name: /Reageer met Tip/i });
		expect(tipButton.getAttribute("aria-pressed")).toBe("true");
	});

	it("toggles optimistically on click and calls POST /api/community/reactions", async () => {
		render(
			<ReactionBar targetType="thread" targetId={42} initialCounts={{}} initialMyReactions={[]} />,
		);
		const btn = screen.getByRole("button", { name: /Reageer met Interesse/i });
		fireEvent.click(btn);
		await waitFor(() => {
			expect(globalThis.fetch as ReturnType<typeof vi.fn>).toHaveBeenCalled();
		});
		const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
		expect(call[0]).toBe("/api/community/reactions");
		expect(call[1].method).toBe("POST");
		const body = JSON.parse(call[1].body);
		expect(body.targetType).toBe("thread");
		expect(body.emoji).toBe("interesse");
	});

	it("does not call API when readOnly=true", () => {
		render(
			<ReactionBar
				targetType="thread"
				targetId={42}
				initialCounts={{}}
				initialMyReactions={[]}
				readOnly
			/>,
		);
		const btn = screen.getByRole("button", { name: /Reageer met Interesse/i });
		fireEvent.click(btn);
		expect(globalThis.fetch).not.toHaveBeenCalled();
	});
});
