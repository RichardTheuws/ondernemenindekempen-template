import { db } from "@/lib/db";
import { gemeenten } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { ImageResponse } from "next/og";

export const alt = "Regio - Ondernemen in de Kempen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({ params }: { params: Promise<{ gemeente: string }> }) {
	const { gemeente } = await params;
	const row = db.select().from(gemeenten).where(eq(gemeenten.slug, gemeente)).get();

	const name = row?.name ?? "Regio niet gevonden";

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
			<div
				style={{
					fontSize: 28,
					color: "#6b7280",
					marginTop: 20,
					display: "flex",
				}}
			>
				{`Bedrijven in ${name}`}
			</div>
			<div
				style={{
					fontSize: 18,
					color: "#9ca3af",
					marginTop: 48,
				}}
			>
				ondernemenindekempen.nl
			</div>
		</div>,
		{ ...size },
	);
}
