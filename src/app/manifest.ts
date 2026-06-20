import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
	return {
		name: "Ondernemen in de Kempen",
		short_name: "OIDK",
		description: "Gratis bedrijvengids voor de Kempen. 32.000+ bedrijven in 48 gemeenten.",
		start_url: "/",
		display: "standalone",
		orientation: "portrait",
		id: "/",
		scope: "/",
		background_color: "#FAFAF8",
		theme_color: "#0C7ABF",
		lang: "nl",
		dir: "ltr",
		categories: ["business", "local"],
		icons: [
			{ src: "/icon?ad58da6771d98dcf", sizes: "32x32", type: "image/png" },
			{ src: "/apple-icon?cd7eb68e5ae1face", sizes: "180x180", type: "image/png" },
		],
		shortcuts: [
			{ name: "Bedrijvengids", url: "/bedrijvengids", description: "Zoek bedrijven in de Kempen" },
			{ name: "Nieuws", url: "/nieuws", description: "Laatste nieuws uit de regio" },
			{ name: "Evenementen", url: "/evenementen", description: "Aankomende evenementen" },
			{ name: "Kennisbank", url: "/kennisbank", description: "Tips voor ondernemers" },
		],
	};
}
