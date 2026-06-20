// @vitest-environment jsdom
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import TrustBadge from "./TrustBadge";

afterEach(cleanup);

describe("TrustBadge", () => {
	it("renders nothing when viewer is not a moderator (even for high level)", () => {
		const { container } = render(<TrustBadge level={3} viewerIsModerator={false} />);
		expect(container.firstChild).toBeNull();
	});

	it("renders nothing for level <2 even when viewer is moderator", () => {
		const { container } = render(<TrustBadge level={1} viewerIsModerator={true} />);
		expect(container.firstChild).toBeNull();
	});

	it("renders for level>=2 AND moderator viewer", () => {
		render(<TrustBadge level={2} viewerIsModerator={true} />);
		expect(screen.getByText("Vertrouwd lid")).toBeTruthy();
	});

	it("shows the correct label for level 3 (moderator)", () => {
		render(<TrustBadge level={3} viewerIsModerator={true} />);
		expect(screen.getByText("Moderator")).toBeTruthy();
	});
});
