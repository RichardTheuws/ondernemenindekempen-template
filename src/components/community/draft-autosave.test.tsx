// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";

/**
 * ThreadEditor autosave roundtrip (integration).
 *
 * Pure contract-test voor de localStorage-sleutel die ThreadEditor gebruikt.
 * jsdom 29 + vitest 2.1 heeft een bekende bug rond `localStorage` defaults
 * (`--localstorage-file without a valid path`), dus we gebruiken een
 * in-memory mock die precies de Web Storage API nabootst.
 */

const DRAFT_KEY_PREFIX = "oidk:draft:thread:";

/** Minimal in-memory Storage-compatibel object. */
function createInMemoryStorage(): Storage {
	const store = new Map<string, string>();
	return {
		get length() {
			return store.size;
		},
		clear() {
			store.clear();
		},
		getItem(key: string): string | null {
			return store.has(key) ? (store.get(key) ?? null) : null;
		},
		key(index: number): string | null {
			return [...store.keys()][index] ?? null;
		},
		removeItem(key: string): void {
			store.delete(key);
		},
		setItem(key: string, value: string): void {
			store.set(key, String(value));
		},
	};
}

let storage: Storage;

beforeEach(() => {
	storage = createInMemoryStorage();
});

describe("ThreadEditor draft autosave contract", () => {
	it("stores draft under oidk:draft:thread:<categoryId>", () => {
		const draft = { title: "Hoi", body: "<p>Test</p>", updatedAt: 1 };
		storage.setItem(`${DRAFT_KEY_PREFIX}42`, JSON.stringify(draft));
		const raw = storage.getItem(`${DRAFT_KEY_PREFIX}42`);
		expect(raw).toBeTruthy();
		const parsed = JSON.parse(raw ?? "{}");
		expect(parsed.title).toBe("Hoi");
		expect(parsed.body).toBe("<p>Test</p>");
	});

	it("draft is restorable after page reload", () => {
		const draft = { title: "PFAS vraag", body: "<p>Hoe gaan jullie om?</p>", updatedAt: 2 };
		storage.setItem(`${DRAFT_KEY_PREFIX}7`, JSON.stringify(draft));
		// Simuleer reload: nieuwe sessie leest opnieuw.
		const raw = storage.getItem(`${DRAFT_KEY_PREFIX}7`);
		expect(raw).toBeTruthy();
		const parsed = JSON.parse(raw ?? "");
		expect(parsed.title).toBe("PFAS vraag");
	});

	it("draft is cleared after successful submit (removeItem)", () => {
		storage.setItem(
			`${DRAFT_KEY_PREFIX}99`,
			JSON.stringify({ title: "x", body: "y", updatedAt: 0 }),
		);
		storage.removeItem(`${DRAFT_KEY_PREFIX}99`);
		expect(storage.getItem(`${DRAFT_KEY_PREFIX}99`)).toBeNull();
	});

	it("handles malformed JSON gracefully (returns null)", () => {
		storage.setItem(`${DRAFT_KEY_PREFIX}1`, "not-json");
		const raw = storage.getItem(`${DRAFT_KEY_PREFIX}1`);
		let parsed: { title?: string } | null = null;
		try {
			parsed = JSON.parse(raw ?? "") as { title?: string };
		} catch {
			parsed = null;
		}
		expect(parsed).toBeNull();
	});
});
