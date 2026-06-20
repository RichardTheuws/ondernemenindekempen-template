import { beforeEach, describe, expect, it, vi } from "vitest";

const fixture: {
	session: { id: number; name: string; phone: string } | null;
	profileRow: Record<string, unknown> | undefined;
	featureFlag: boolean;
	listing: { id: number; author_id: number; deleted_at: number | null; status: string } | undefined;
	imageCount: number;
	magicBytesOk: boolean;
} = {
	session: null,
	profileRow: undefined,
	featureFlag: true,
	listing: undefined,
	imageCount: 0,
	magicBytesOk: true,
};

vi.mock("@/lib/profile-auth", () => ({
	validateProfileSession: vi.fn(async () => fixture.session),
}));
vi.mock("@/lib/rate-limit", () => ({
	rateLimit: vi.fn(() => ({ success: true, remaining: 100 })),
}));
vi.mock("next/headers", () => ({
	headers: vi.fn().mockResolvedValue({
		get: (k: string) => (k === "x-forwarded-for" ? "127.0.0.1" : null),
	}),
}));
vi.mock("@/lib/classifieds/feature-flag", () => ({
	isClassifiedsEnabled: vi.fn(async () => fixture.featureFlag),
	assertClassifiedsEnabled: vi.fn(async () => {
		if (!fixture.featureFlag) {
			const { CommunityError } = await import("@/lib/community/errors");
			throw new CommunityError("E_FTS_INDEX_UNAVAILABLE");
		}
	}),
	readGracePeriodDays: vi.fn(() => 7),
}));
vi.mock("@/lib/image-processing", () => ({
	validateImageBuffer: vi.fn(() => fixture.magicBytesOk),
	processImage: vi.fn(async () => Buffer.from([0x52, 0x49, 0x46, 0x46])),
}));
vi.mock("node:fs", () => ({
	existsSync: vi.fn(() => true),
	mkdirSync: vi.fn(),
	writeFileSync: vi.fn(),
}));

vi.mock("@/lib/db", () => ({
	sqlite: {
		prepare: vi.fn((query: string) => {
			if (query.includes("is_moderator") && query.includes("profile_users")) {
				return { get: () => fixture.profileRow };
			}
			if (query.startsWith("SELECT id, author_id, deleted_at, status FROM classifieds_listings")) {
				return { get: () => fixture.listing };
			}
			if (query.includes("COUNT(*) AS n FROM classifieds_images")) {
				return { get: () => ({ n: fixture.imageCount }) };
			}
			if (query.startsWith("INSERT INTO classifieds_images")) {
				return { run: () => ({ lastInsertRowid: 99 }) };
			}
			throw new Error(`Unmocked: ${query}`);
		}),
	},
}));

function mockAuth(id = 5, isMod = false) {
	fixture.session = { id, name: "Alice", phone: "+31612345678" };
	fixture.profileRow = {
		id,
		name: "Alice",
		phone: "+31612345678",
		email: "a@b.nl",
		status: "active",
		country_code: "nl",
		trust_level: 2,
		is_moderator: isMod ? 1 : 0,
	};
}

function makeJpegFile(): File {
	// Minimal JPEG magic bytes.
	const jpegHeader = new Uint8Array([0xff, 0xd8, 0xff, 0xe0]);
	return new File([jpegHeader], "photo.jpg", { type: "image/jpeg" });
}

async function callPost(id: number, file: File | null, opts: { origin?: string } = {}) {
	const { POST } = await import("./route");
	const formData = new FormData();
	if (file) formData.append("file", file);
	const slug = `listing-${id}`;
	const req = new Request(`http://localhost/api/vraag-en-aanbod/${slug}/images`, {
		method: "POST",
		headers: {
			origin: opts.origin ?? "https://www.ondernemenindekempen.nl",
		},
		body: formData,
	});
	return POST(req, { params: Promise.resolve({ slug }) });
}

describe("POST /api/vraag-en-aanbod/[slug]/images", () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mockAuth(5);
		fixture.featureFlag = true;
		fixture.listing = { id: 1, author_id: 5, deleted_at: null, status: "published" };
		fixture.imageCount = 0;
		fixture.magicBytesOk = true;
	});

	it("uploads first image for author", async () => {
		const res = await callPost(1, makeJpegFile());
		expect(res.status).toBe(201);
		const body = (await res.json()) as { totalImages: number; image: { path: string } };
		expect(body.totalImages).toBe(1);
		expect(body.image.path).toMatch(/^classifieds\/1\/.+\.webp$/);
	});

	it("rejects when 4 images already uploaded", async () => {
		fixture.imageCount = 4;
		const res = await callPost(1, makeJpegFile());
		expect(res.status).toBe(409);
	});

	it("rejects non-image MIME types", async () => {
		const textFile = new File(["hello"], "doc.txt", { type: "text/plain" });
		const res = await callPost(1, textFile);
		expect(res.status).toBe(422);
	});

	it("rejects when magic-bytes validation fails", async () => {
		fixture.magicBytesOk = false;
		const res = await callPost(1, makeJpegFile());
		expect(res.status).toBe(422);
	});

	it("rejects non-author (non-mod)", async () => {
		mockAuth(99, false);
		const res = await callPost(1, makeJpegFile());
		expect(res.status).toBe(403);
	});

	it("rejects when no file supplied", async () => {
		const res = await callPost(1, null);
		expect(res.status).toBe(422);
	});

	it("rejects closed listings", async () => {
		fixture.listing = { id: 1, author_id: 5, deleted_at: null, status: "closed" };
		const res = await callPost(1, makeJpegFile());
		expect(res.status).toBe(409);
	});
});
