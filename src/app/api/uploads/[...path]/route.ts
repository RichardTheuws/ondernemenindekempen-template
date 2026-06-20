import { existsSync, readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { NextResponse } from "next/server";

const UPLOAD_ROOT = join(process.cwd(), "public", "uploads");

const MIME_TYPES: Record<string, string> = {
	".webp": "image/webp",
	".jpg": "image/jpeg",
	".jpeg": "image/jpeg",
	".png": "image/png",
	".gif": "image/gif",
};

export async function GET(_request: Request, { params }: { params: Promise<{ path: string[] }> }) {
	const { path } = await params;
	const filePath = resolve(UPLOAD_ROOT, ...path);

	// Prevent path traversal
	if (!filePath.startsWith(UPLOAD_ROOT)) {
		return new NextResponse("Forbidden", { status: 403 });
	}

	if (!existsSync(filePath)) {
		return new NextResponse("Not found", { status: 404 });
	}

	const ext = extname(filePath).toLowerCase();
	const contentType = MIME_TYPES[ext];

	if (!contentType) {
		return new NextResponse("Forbidden", { status: 403 });
	}

	const buffer = readFileSync(filePath);

	return new NextResponse(buffer, {
		headers: {
			"Content-Type": contentType,
			"Cache-Control": "public, max-age=31536000, immutable",
			"X-Content-Type-Options": "nosniff",
			"Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'",
		},
	});
}
