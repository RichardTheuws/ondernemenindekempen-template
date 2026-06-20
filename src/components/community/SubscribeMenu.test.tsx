// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SubscribeMenu from "./SubscribeMenu";

beforeEach(() => {
	vi.stubGlobal(
		"fetch",
		vi.fn(async () => ({
			ok: true,
			json: async () => ({ ok: true }),
		})),
	);
});

afterEach(() => {
	cleanup();
	vi.restoreAllMocks();
});

describe("SubscribeMenu", () => {
	it("shows 'Volg deze categorie' when not subscribed", () => {
		render(<SubscribeMenu targetType="category" targetId={1} initial={null} />);
		expect(screen.getByRole("button", { name: /Volg deze categorie/i })).toBeTruthy();
	});

	it("shows 'Je volgt dit' when initial subscription present", () => {
		render(
			<SubscribeMenu
				targetType="category"
				targetId={1}
				initial={{ notificationLevel: "mentions", digestFrequency: "weekly" }}
			/>,
		);
		expect(screen.getByRole("button", { name: /Je volgt dit/i })).toBeTruthy();
	});

	it("toggling calls POST /api/community/subscriptions", async () => {
		render(<SubscribeMenu targetType="thread" targetId={77} initial={null} />);
		const btn = screen.getByRole("button", { name: /Volg deze thread/i });
		fireEvent.click(btn);
		await waitFor(() => {
			expect(globalThis.fetch).toHaveBeenCalled();
		});
		const call = (globalThis.fetch as ReturnType<typeof vi.fn>).mock.calls[0];
		expect(call[0]).toBe("/api/community/subscriptions");
		const body = JSON.parse(call[1].body);
		expect(body.targetType).toBe("thread");
		expect(body.targetId).toBe(77);
		// When toggling on from no-sub state, default level=mentions
		expect(body.notificationLevel).toBe("mentions");
	});

	it("expanded menu shows all NotificationLevel values", () => {
		render(
			<SubscribeMenu
				targetType="thread"
				targetId={77}
				initial={{ notificationLevel: "all", digestFrequency: "daily" }}
			/>,
		);
		const expand = screen.getByLabelText("Notificatie-voorkeuren openen");
		fireEvent.click(expand);
		const selects = screen.getAllByRole("combobox");
		expect(selects.length).toBe(2);
		// First select is notification level — ensure all 3 options present.
		const levelOptions = Array.from(selects[0].querySelectorAll("option")).map((o) =>
			o.getAttribute("value"),
		);
		expect(levelOptions).toEqual(expect.arrayContaining(["all", "mentions", "none"]));
	});
});
