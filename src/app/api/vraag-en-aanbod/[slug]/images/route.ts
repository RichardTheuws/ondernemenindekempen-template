import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
/**
 * POST /api/vraag-en-aanbod/[id]/images — upload 1 image to an existing listing.
 *
 * Multipart (field name: "file"). Max 5MB, max 4 images per listing total.
 * Reuses the existing `image-processing.ts` pipeline (magic-bytes validation,
 * sharp → WebP, crypto-random filename).
 *
 * Storage convention (brief-05 §3.6 + §1.8):
 *   /data/oidk-uploads/classifieds/<listing_id>/<uuid>.webp
 * served via the existing `/api/uploads/[...path]` proxy route.
 *
 * Note on upload-dir: follows the codebase's current pattern of writing to
 * `public/uploads/...` for local dev; in production the Dockerfile mounts
 * `oidk-uploads` at that location (verified in entrypoint). Path is relative
 * so records are portable between environments.
 */
import { ClassifiedsError } from "@/lib/classifieds/errors";
import { assertClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import type { UploadImageResponse } from "@/lib/classifieds/types";
import { requireProfileSession } from "@/lib/community/auth";
import { CommunityError } from "@/lib/community/errors";
import { assertValidOrigin, successResponse, toErrorResponse } from "@/lib/community/handler-utils";
import { sqlite } from "@/lib/db";
import { processImage, validateImageBuffer } from "@/lib/image-processing";

export const dynamic = "force-dynamic";

const MAX_IMAGES_PER_LISTING = 4;
const MAX_FILE_SIZE = 5 * 1024 * 1024;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request: Request, { params }: { params: Promise<{ slug: string }> }) {
	try {
		assertValidOrigin(request);
		await assertClassifiedsEnabled();
		const user = await requireProfileSession();
		const { slug } = await params;
		if (!slug) throw new CommunityError("E_LISTING_NOT_FOUND");

		const row = sqlite
			.prepare("SELECT id, author_id, deleted_at, status FROM classifieds_listings WHERE slug = ?")
			.get(slug) as
			| { id: number; author_id: number; deleted_at: number | null; status: string }
			| undefined;
		if (!row || row.deleted_at) throw new CommunityError("E_LISTING_NOT_FOUND");
		if (row.author_id !== user.id && !user.isModerator) {
			throw new CommunityError("E_TRUST_LEVEL_TOO_LOW");
		}
		if (row.status === "closed") {
			throw new ClassifiedsError("E_LISTING_CLOSED");
		}

		// Count existing images.
		const countRow = sqlite
			.prepare("SELECT COUNT(*) AS n FROM classifieds_images WHERE listing_id = ?")
			.get(row.id) as { n: number };
		if (countRow.n >= MAX_IMAGES_PER_LISTING) {
			throw new ClassifiedsError("E_LISTING_IMAGE_LIMIT");
		}

		const formData = await request.formData();
		const file = formData.get("file") as File | null;
		if (!file) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { file: "Geen bestand ontvangen" },
			});
		}
		if (!ALLOWED_TYPES.includes(file.type)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { file: "Alleen JPG, PNG, WebP, GIF toegestaan" },
			});
		}
		if (file.size > MAX_FILE_SIZE) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { file: "Maximaal 5MB" },
			});
		}

		const rawBuffer = Buffer.from(await file.arrayBuffer());
		if (!validateImageBuffer(rawBuffer, file.type)) {
			throw new CommunityError("E_VALIDATION_FAILED", {
				fields: { file: "Bestandsinhoud komt niet overeen met het bestandstype" },
			});
		}
		const processed = await processImage(rawBuffer, { type: "image" });

		// Filename via crypto-random — NEVER trust the user-supplied name.
		const uuid = randomBytes(16).toString("hex");
		const filename = `${uuid}.webp`;
		const relPath = `classifieds/${row.id}/${filename}`;
		const uploadDir = join(process.cwd(), "public", "uploads", "classifieds", String(row.id));
		if (!existsSync(uploadDir)) {
			mkdirSync(uploadDir, { recursive: true });
		}
		writeFileSync(join(uploadDir, filename), processed);

		const now = Math.floor(Date.now() / 1000);
		const res = sqlite
			.prepare(
				"INSERT INTO classifieds_images (listing_id, path, sort_order, created_at) VALUES (?, ?, ?, ?)",
			)
			.run(row.id, relPath, countRow.n, now);

		const response: UploadImageResponse = {
			ok: true,
			image: {
				id: Number(res.lastInsertRowid),
				listingId: row.id,
				path: relPath,
				sortOrder: countRow.n,
				createdAt: now,
			},
			totalImages: countRow.n + 1,
		};
		return successResponse(response, { status: 201 });
	} catch (err) {
		return toErrorResponse(err);
	}
}
