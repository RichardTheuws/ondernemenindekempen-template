import { beforeEach, describe, expect, it, vi } from "vitest";

type ConversationRow = {
	id: number;
	subject: string;
	participant_one: number;
	participant_two: number;
	is_admin_thread: number;
};

type RecipientRow = { email: string | null; name: string; status: string };

type Fixture = {
	conversation: ConversationRow | undefined;
	recipient: RecipientRow | undefined;
	hasClaim: boolean;
};

const fixture: Fixture = {
	conversation: undefined,
	recipient: undefined,
	hasClaim: true,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(),
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (key: string) => (key === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/email/transactional", () => ({
	sendNewMessageEmail: vi.fn().mockResolvedValue(undefined),
}));
vi.mock("@/lib/notifications", () => ({
	sendTelegram: vi.fn().mockResolvedValue(undefined),
	notifyUserOfNewMessage: vi.fn().mockResolvedValue(undefined),
	escapeHtml: (s: string) => s,
}));
vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("FROM claims")) {
				return { get: () => (fixture.hasClaim ? { "1": 1 } : undefined) };
			}
			if (query.includes("FROM conversations WHERE id")) {
				return { get: () => fixture.conversation };
			}
			if (query.includes("FROM profile_users")) {
				return { get: () => fixture.recipient };
			}
			if (query.startsWith("INSERT INTO conversation_messages")) {
				return { run: () => ({ lastInsertRowid: 99 }) };
			}
			if (query.startsWith("UPDATE conversations")) {
				return { run: () => ({ changes: 1 }) };
			}
			throw new Error(`Unmocked query: ${query}`);
		}),
	},
}));

async function callPost(conversationId: string, body = { body: "Hallo" }) {
	const { POST } = await import("./route");
	const req = new Request(
		`http://localhost/api/berichten/conversations/${conversationId}/messages`,
		{
			method: "POST",
			body: JSON.stringify(body),
			headers: { "content-type": "application/json" },
		},
	);
	return POST(req, { params: Promise.resolve({ id: conversationId }) });
}

describe("POST /api/berichten/conversations/[id]/messages", () => {
	beforeEach(async () => {
		vi.clearAllMocks();
		const { validateProfileSession } = await import("@/lib/profile-auth");
		vi.mocked(validateProfileSession).mockResolvedValue({
			id: 1,
			email: "a@b.nl",
			name: "Alice",
		} as never);
		const { __resetEmailDebounceForTests } = await import("@/lib/notification-debounce");
		__resetEmailDebounceForTests();
		fixture.hasClaim = true;
		fixture.conversation = {
			id: 10,
			subject: "Test",
			participant_one: 1,
			participant_two: 2,
			is_admin_thread: 0,
		};
		fixture.recipient = { email: "bob@example.nl", name: "Bob", status: "active" };
	});

	it("retourneert 400 als ontvanger gesuspendeerd is (PRD §3.1.6)", async () => {
		fixture.recipient = { email: "bob@example.nl", name: "Bob", status: "suspended" };
		const res = await callPost("10");
		expect(res.status).toBe(400);
		const body = await res.json();
		expect(body.error).toMatch(/niet meer actief/i);
	});

	it("retourneert 400 als ontvanger verwijderd is", async () => {
		fixture.recipient = { email: null, name: "Bob", status: "deleted" };
		const res = await callPost("10");
		expect(res.status).toBe(400);
	});

	it("stuurt Telegram naar admin ZONDER debounce (rapid-fire admin-thread)", async () => {
		// Admin-thread: participant_two = 0
		fixture.conversation = {
			id: 20,
			subject: "Admin-gesprek",
			participant_one: 1,
			participant_two: 0,
			is_admin_thread: 1,
		};
		const { sendTelegram } = await import("@/lib/notifications");
		const { sendNewMessageEmail } = await import("@/lib/email/transactional");

		const r1 = await callPost("20", { body: "Eerste" });
		const r2 = await callPost("20", { body: "Tweede meteen erna" });
		const r3 = await callPost("20", { body: "Derde ook meteen" });

		expect(r1.status).toBe(201);
		expect(r2.status).toBe(201);
		expect(r3.status).toBe(201);
		// Admin-Telegram moet ALLE drie keren gestuurd zijn, debounce geldt hier niet
		expect(vi.mocked(sendTelegram)).toHaveBeenCalledTimes(3);
		// Email-flow is niet geraakt voor admin-thread
		expect(vi.mocked(sendNewMessageEmail)).not.toHaveBeenCalled();
	});

	it("debounced user-to-user email binnen 15 minuten (slechts 1 mail bij 3 berichten)", async () => {
		const { sendNewMessageEmail } = await import("@/lib/email/transactional");
		const { sendTelegram } = await import("@/lib/notifications");

		await callPost("10", { body: "1" });
		await callPost("10", { body: "2" });
		await callPost("10", { body: "3" });

		expect(vi.mocked(sendNewMessageEmail)).toHaveBeenCalledTimes(1);
		// Geen Telegram bij user-to-user
		expect(vi.mocked(sendTelegram)).not.toHaveBeenCalled();
	});
});
