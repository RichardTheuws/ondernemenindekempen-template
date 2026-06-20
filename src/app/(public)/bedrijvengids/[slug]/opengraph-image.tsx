import { db } from "@/lib/db";
import { businesses } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";

export const alt = "Bedrijfsprofiel";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
	const { slug } = await params;
	const business = db.select().from(businesses).where(eq(businesses.slug, slug)).get();

	const name = business?.name ?? "Bedrijf niet gevonden";
	const city = business?.city ?? "";

	return new ImageResponse(
		<div
			style={{
				background: "#ffffff",
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				padding: "80px",
			}}
		>
			<div
				style={{
					fontSize: 56,
					fontWeight: 700,
					color: "#111827",
					textAlign: "center",
					lineHeight: 1.2,
					maxWidth: "900px",
				}}
			>
				{name}
			</div>
			{city && (
				<div
					style={{
						fontSize: 28,
						color: "#6b7280",
						marginTop: 20,
					}}
				>
					{city}
				</div>
			)}
			<div
				style={{
					fontSize: 18,
					color: "#9ca3af",
					marginTop: 48,
					display: "flex",
					alignItems: "center",
					gap: 8,
				}}
			>
				Ondernemen in de Kempen
			</div>
		</div>,
		{ ...size },
	);
}
