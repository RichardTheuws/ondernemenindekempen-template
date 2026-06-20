import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { validateSession } from "@/lib/auth";
import { processImage, validateImageBuffer } from "@/lib/image-processing";
import { NextResponse } from "next/server";

const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5MB
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];

export async function POST(request: Request) {
	const user = await validateSession();
	if (!user) {
		return NextResponse.json({ error: "Niet geautoriseerd" }, { status: 401 });
	}

	const formData = await request.formData();
	const file = formData.get("file") as File | null;
	const context = (formData.get("context") as string) ?? "business";
	const type = formData.get("type") as string; // "logo" or "image"

	if (!file || !type) {
		return NextResponse.json({ error: "Bestand en type zijn verplicht" }, { status: 400 });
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
		type: type === "logo" ? "logo" : "image",
	});

	const timestamp = Date.now();

	// Feedback image upload
	if (context === "feedback") {
		const feedbackId = formData.get("feedbackId") as string;
		if (!feedbackId || !/^\d+$/.test(feedbackId)) {
			return NextResponse.json({ error: "Ongeldig feedback-ID" }, { status: 400 });
		}

		const uploadDir = join(process.cwd(), "public", "uploads", "admin", "feedback", feedbackId);
		if (!existsSync(uploadDir)) {
			mkdirSync(uploadDir, { recursive: true });
		}

		const filename = `${timestamp}.webp`;
		writeFileSync(join(uploadDir, filename), processedBuffer);

		const url = `/uploads/admin/feedback/${feedbackId}/${filename}`;
		return NextResponse.json({ url });
	}

	// Default: business image upload
	const businessId = formData.get("businessId") as string;
	if (!businessId || !/^\d+$/.test(businessId)) {
		return NextResponse.json({ error: "Ongeldig bedrijf-ID" }, { status: 400 });
	}

	const uploadDir = join(process.cwd(), "public", "uploads", "businesses", businessId);
	if (!existsSync(uploadDir)) {
		mkdirSync(uploadDir, { recursive: true });
	}

	const filename = type === "logo" ? `logo-${timestamp}.webp` : `image-${timestamp}.webp`;
	writeFileSync(join(uploadDir, filename), processedBuffer);

	const url = `/uploads/businesses/${businessId}/${filename}`;
	return NextResponse.json({ url });
}
