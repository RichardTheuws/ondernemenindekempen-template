import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function Icon() {
	return new ImageResponse(
		<div
			style={{
				fontSize: 108,
				background: "#111827",
				width: "100%",
				height: "100%",
				display: "flex",
				alignItems: "center",
				justifyContent: "center",
				color: "#ffffff",
				borderRadius: 36,
				fontWeight: 700,
			}}
		>
			K
		</div>,
		{ ...size },
	);
}
