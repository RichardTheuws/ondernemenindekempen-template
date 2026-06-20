import { afterEach, describe, expect, it } from "vitest";
import { __resetEmailDebounceForTests, shouldSendEmailToUser } from "./notification-debounce";

describe("shouldSendEmailToUser", () => {
	afterEach(() => {
		__resetEmailDebounceForTests();
	});

	it("laat het eerste bericht per conversation door", () => {
		expect(shouldSendEmailToUser(1)).toBe(true);
	});

	it("blokkeert een tweede bericht binnen 15 minuten voor dezelfde conversation", () => {
		expect(shouldSendEmailToUser(1)).toBe(true);
		expect(shouldSendEmailToUser(1)).toBe(false);
		expect(shouldSendEmailToUser(1)).toBe(false);
	});

	it("debounced per conversation-id onafhankelijk", () => {
		expect(shouldSendEmailToUser(1)).toBe(true);
		expect(shouldSendEmailToUser(2)).toBe(true);
		expect(shouldSendEmailToUser(1)).toBe(false);
		expect(shouldSendEmailToUser(2)).toBe(false);
	});
});
