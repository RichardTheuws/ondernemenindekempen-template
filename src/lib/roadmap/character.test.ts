import { describe, expect, it } from "vitest";
import {
	CHARACTER_MESSAGES_BY_CONTEXT,
	DEFAULT_CHARACTER_MESSAGE,
	SESSION_SHOWN_KEY,
	messageForPath,
	pathToContextKey,
	shouldShowInSession,
} from "./character";

describe("pathToContextKey", () => {
	it("maps root and empty to 'homepage'", () => {
		expect(pathToContextKey("")).toBe("homepage");
		expect(pathToContextKey("/")).toBe("homepage");
	});

	it("shares a key for detail pages and their parent section", () => {
		expect(pathToContextKey("/bedrijvengids")).toBe("bedrijvengids");
		expect(pathToContextKey("/bedrijvengids/alpha")).toBe("bedrijvengids");
		expect(pathToContextKey("/bedrijvengids/beta")).toBe("bedrijvengids");
	});

	it("separates /profiel/dashboard from /profiel", () => {
		expect(pathToContextKey("/profiel")).toBe("profiel");
		expect(pathToContextKey("/profiel/dashboard")).toBe("profiel-dashboard");
	});

	it("marks admin and survey paths as their own sentinel keys", () => {
		expect(pathToContextKey("/admin")).toBe("admin");
		expect(pathToContextKey("/admin/bedrijven")).toBe("admin");
		expect(pathToContextKey("/survey/richting")).toBe("survey");
	});

	it("strips query strings and hashes", () => {
		expect(pathToContextKey("/nieuws?land=nl")).toBe("nieuws");
		expect(pathToContextKey("/nieuws#top")).toBe("nieuws");
	});
});

describe("shouldShowInSession", () => {
	it("always hides on admin and survey, regardless of session state", () => {
		expect(shouldShowInSession("admin", false)).toBe(false);
		expect(shouldShowInSession("admin", true)).toBe(false);
		expect(shouldShowInSession("survey", false)).toBe(false);
		expect(shouldShowInSession("survey", true)).toBe(false);
	});

	it("shows when this session has not seen the character yet", () => {
		expect(shouldShowInSession("homepage", false)).toBe(true);
		expect(shouldShowInSession("kennisbank", false)).toBe(true);
	});

	it("hides when the session-shown flag is set", () => {
		expect(shouldShowInSession("homepage", true)).toBe(false);
		expect(shouldShowInSession("nieuws", true)).toBe(false);
	});
});

describe("messageForPath", () => {
	it("returns the homepage variant for '/'", () => {
		expect(messageForPath("/")).toBe(CHARACTER_MESSAGES_BY_CONTEXT.homepage);
	});

	it("falls back to the default message on an unknown context", () => {
		expect(messageForPath("/zomaar-een-pagina")).toBe(DEFAULT_CHARACTER_MESSAGE);
	});

	it("contains no proper-name references in any built-in message", () => {
		const allText = [
			DEFAULT_CHARACTER_MESSAGE.text,
			...Object.values(CHARACTER_MESSAGES_BY_CONTEXT).map((m) => m.text),
		].join(" ");
		expect(allText).not.toMatch(/Jaon/i);
	});
});

describe("SESSION_SHOWN_KEY", () => {
	it("uses a stable, namespaced key so older entries do not collide", () => {
		expect(SESSION_SHOWN_KEY).toBe("oidk_character_shown");
	});
});
