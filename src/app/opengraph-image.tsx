import { ImageResponse } from "next/og";

export const runtime = "edge";
export const alt = "Ondernemen in de Kempen — Gratis bedrijvengids voor de Kempen";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
	return new ImageResponse(
		<div
			style={{
				background: "linear-gradient(135deg, #1a1208 0%, #2d1f0e 40%, #1a1208 100%)",
				width: "100%",
				height: "100%",
				display: "flex",
				flexDirection: "column",
				alignItems: "center",
				justifyContent: "center",
				padding: "60px 80px",
			}}
		>
			<div
				style={{
					fontSize: 56,
					fontWeight: 700,
					color: "#f5f0eb",
					textAlign: "center",
					lineHeight: 1.2,
					letterSpacing: "-0.02em",
				}}
			>
				Ondernemen in de Kempen
			</div>
			<div
				style={{
					fontSize: 24,
					color: "#d4a574",
					marginTop: 20,
					textAlign: "center",
					fontWeight: 500,
				}}
			>
				32.000+ bedrijven in 48 gemeenten
			</div>
			<div
				style={{
					fontSize: 18,
					color: "#8b7355",
					marginTop: 40,
					textAlign: "center",
				}}
			>
				Gratis bedrijvengids — ondernemenindekempen.nl
			</div>
		</div>,
		{ ...size },
	);
}
