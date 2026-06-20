import sharp from "sharp";

const MAGIC_BYTES: Record<string, number[][]> = {
	"image/jpeg": [[0xff, 0xd8, 0xff]],
	"image/png": [[0x89, 0x50, 0x4e, 0x47]],
	"image/gif": [[0x47, 0x49, 0x46, 0x38]],
	"image/webp": [], // checked via RIFF header
};

export function validateImageBuffer(buffer: Buffer, claimedType: string): boolean {
	if (!MAGIC_BYTES[claimedType] && claimedType !== "image/webp") return false;

	// WebP: starts with RIFF....WEBP
	if (claimedType === "image/webp") {
		return (
			buffer.length >= 12 &&
			buffer[0] === 0x52 && // R
			buffer[1] === 0x49 && // I
			buffer[2] === 0x46 && // F
			buffer[3] === 0x46 && // F
			buffer[8] === 0x57 && // W
			buffer[9] === 0x45 && // E
			buffer[10] === 0x42 && // B
			buffer[11] === 0x50 // P
		);
	}

	const signatures = MAGIC_BYTES[claimedType];
	return signatures.some((sig) => sig.every((byte, i) => buffer.length > i && buffer[i] === byte));
}

interface ProcessImageOptions {
	type: "logo" | "image";
}

export async function processImage(buffer: Buffer, options: ProcessImageOptions): Promise<Buffer> {
	const { type } = options;

	if (type === "logo") {
		return sharp(buffer)
			.resize(260, 100, { fit: "inside", withoutEnlargement: true })
			.webp({ quality: 85 })
			.toBuffer();
	}

	return sharp(buffer)
		.resize(800, undefined, { fit: "inside", withoutEnlargement: true })
		.webp({ quality: 80 })
		.toBuffer();
}
