import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";
import { BRAND } from "./brand-style-guide";

interface GenerateImageOptions {
	prompt: string;
	width?: number;
	height?: number;
	model?: string;
}

interface FalImage {
	url: string;
	width: number;
	height: number;
	content_type: string;
}

interface FalResponse {
	images: FalImage[];
	seed: number;
	prompt: string;
}

/**
 * Generate an image using fal.ai FLUX Pro 1.1.
 * Rich, warm, painterly style — Dutch Golden Age inspired.
 */
export async function generateImage(
	options: GenerateImageOptions,
): Promise<{ url: string; seed: number }> {
	const apiKey = process.env.FAL_KEY;
	if (!apiKey) {
		throw new Error("FAL_KEY environment variable is not set");
	}

	const model = options.model ?? BRAND.model;
	const response = await fetch(`https://fal.run/${model}`, {
		method: "POST",
		headers: {
			Authorization: `Key ${apiKey}`,
			"Content-Type": "application/json",
		},
		body: JSON.stringify({
			prompt: options.prompt,
			image_size: {
				width: options.width ?? BRAND.imageSize.hero.width,
				height: options.height ?? BRAND.imageSize.hero.height,
			},
			num_images: 1,
			safety_tolerance: "5",
		}),
	});

	if (!response.ok) {
		const errorText = await response.text();
		throw new Error(`fal.ai API error (${response.status}): ${errorText}`);
	}

	const data = (await response.json()) as FalResponse;
	if (!data.images?.[0]?.url) {
		throw new Error("fal.ai returned no images");
	}

	return { url: data.images[0].url, seed: data.seed };
}

/**
 * Generate an image and save it locally as WebP.
 * Returns the relative URL path (e.g., "/uploads/articles/42/featured.webp").
 */
export async function generateAndSave(
	prompt: string,
	savePath: string,
	filename: string,
	size?: { width: number; height: number },
): Promise<string> {
	const width = size?.width ?? 1200;
	const height = size?.height ?? 675;

	const { url, seed } = await generateImage({ prompt, width, height });

	// Download from fal.ai CDN
	const imageResponse = await fetch(url);
	if (!imageResponse.ok) {
		throw new Error(`Failed to download image from ${url}`);
	}
	const buffer = Buffer.from(await imageResponse.arrayBuffer());

	// Convert to WebP (no resize — fal.ai already generates at target dimensions)
	const webpBuffer = await sharp(buffer).webp({ quality: 82 }).toBuffer();

	// Save to public/uploads/{savePath}/{filename}.webp
	const dir = join(process.cwd(), "public", "uploads", savePath);
	await mkdir(dir, { recursive: true });
	const filePath = join(dir, `${filename}.webp`);
	await writeFile(filePath, webpBuffer);

	const relativePath = `/uploads/${savePath}/${filename}.webp`;
	console.log(`  Generated (seed: ${seed}) → ${relativePath}`);
	return relativePath;
}
