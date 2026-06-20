import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { db } from "@/lib/db";
import { claims } from "@/lib/db/schema";
import { processImage, validateImageBuffer } from "@/lib/image-processing";
import { validateProfileSession } from "@/lib/profile-auth";
import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request: Request) {
	const session = await validateProfileSession();
	if (!session) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const formData = await request.formData();
	const file = formData.get("file") as File | null;
	const entityType = formData.get("entityType") as string;
	const entityId = formData.get("entityId") as string;
	const type = formData.get("type") as string; // "logo" or "image"

	if (!file || !entityType || !entityId || !type) {
		return NextResponse.json(
			{ error: "Bestand, entity type, ID en type zijn verplicht" },
			{ status: 400 },
		);
	}

	if (!/^\d+$/.test(entityId)) {
		return NextResponse.json({ error: "Ongeldig entity-ID" }, { status: 400 });
	}

	if (!["business", "association", "gemeente"].includes(entityType)) {
		return NextResponse.json({ error: "Ongeldig entity type" }, { status: 400 });
	}

	if (!["logo", "image"].includes(type)) {
		return NextResponse.json({ error: "Ongeldig upload type" }, { status: 400 });
	}

	// Verify approved claim
	const claim = db
		.select()
		.from(claims)
		.where(
			and(
				eq(claims.claimantId, session.id),
				eq(claims.entityType, entityType as "business" | "association" | "gemeente"),
				eq(claims.entityId, Number(entityId)),
				eq(claims.status, "approved"),
			),
		)
		.get();

	if (!claim) {
		return NextResponse.json(
			{ error: "Je hebt geen goedgekeurde claim voor dit profiel" },
			{ status: 403 },
		);
	}

	if (!ALLOWED_TYPES.includes(file.type)) {
		return NextResponse.json(
			{ error: "Alleen JPG, PNG, WebP en GIF zijn toegestaan" },
			{ status: 400 },
		);
	}

	if (file.size > MAX_FILE_SIZE) {
		return NextResponse.json({ error: "Bestand mag maximaal 5MB zijn" }, { status: 400 });
	}

	// Validate and process image
	const rawBuffer = Buffer.from(await file.arrayBuffer());

	if (!validateImageBuffer(rawBuffer, file.type)) {
		return NextResponse.json(
			{ error: "Bestandsinhoud komt niet overeen met het bestandstype" },
			{ status: 400 },
		);
	}

	const processedBuffer = await processImage(rawBuffer, {
		type: type as "logo" | "image",
	});

	// Create directory
	const folderName = entityType === "business" ? "businesses" : `${entityType}s`;
	const uploadDir = join(process.cwd(), "public", "uploads", folderName, entityId);
	if (!existsSync(uploadDir)) {
		mkdirSync(uploadDir, { recursive: true });
	}

	// Generate filename
	const timestamp = Date.now();
	const filename = type === "logo" ? `logo-${timestamp}.webp` : `image-${timestamp}.webp`;

	writeFileSync(join(uploadDir, filename), processedBuffer);

	const url = `/uploads/${folderName}/${entityId}/${filename}`;

	return NextResponse.json({ url });
}
