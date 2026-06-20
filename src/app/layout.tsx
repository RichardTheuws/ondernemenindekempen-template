import FeedbackButton from "@/components/feedback-button";
import { WebVitalsBeacon } from "@/components/web-vitals-beacon";
import { SITE_URL } from "@/lib/constants";
import { ORG_ID, ORG_LOGO_URL, WEBSITE_ID } from "@/lib/schemas";
import type { Metadata, Viewport } from "next";
import "./globals.css";

// Native script-tag voor JSON-LD: next/script renderde deze via __next_f.push()
// waardoor zoekmachines en LLM-crawlers zonder JS-rendering hem niet zagen.

const ORG_WEBSITE_GRAPH = {
	"@context": "https://schema.org",
	"@graph": [
		{
			"@type": "Organization",
			"@id": ORG_ID,
			name: "Ondernemen in de Kempen",
			alternateName: "OIDK",
			url: SITE_URL,
			logo: ORG_LOGO_URL,
			description:
				"Gratis non-profit bedrijvengids voor de Kempen — 32.000 bedrijven in 48 gemeenten",
			foundingDate: "2015",
			founder: {
				"@type": "Person",
				name: "Richard Theuws",
				url: "https://theuws.com",
			},
			sameAs: ["https://www.facebook.com/ondernemenindekempen/", "https://theuws.com"],
			areaServed: {
				"@type": "Place",
				name: "De Kempen (Noord-Brabant en Belgische Kempen)",
			},
		},
		{
			"@type": "WebSite",
			"@id": WEBSITE_ID,
			url: SITE_URL,
			name: "Ondernemen in de Kempen",
			inLanguage: "nl-NL",
			publisher: { "@id": ORG_ID },
			potentialAction: {
				"@type": "SearchAction",
				target: {
					"@type": "EntryPoint",
					urlTemplate: `${SITE_URL}/bedrijvengids?zoek={search_term_string}`,
				},
				"query-input": "required name=search_term_string",
			},
		},
	],
};

export const viewport: Viewport = {
	width: "device-width",
	initialScale: 1,
	viewportFit: "cover",
	themeColor: "#0C7ABF",
};

export const metadata: Metadata = {
	title: {
		default: "Ondernemen in de Kempen — Gratis bedrijvengids",
		template: "%s | Ondernemen in de Kempen",
	},
	description:
		"De gratis bedrijvengids voor ondernemers in de Kempen. Vind lokale bedrijven, diensten en producten in Noord-Brabant en de Belgische Kempen.",
	metadataBase: new URL(SITE_URL),
	alternates: {
		canonical: "/",
		// hreflang sitewide-default: homepage bedient zowel NL- als BE-publiek.
		// Page-specifieke hreflang (bijv. /regio/[gemeente]) wordt per route ingevuld.
		languages: {
			"nl-NL": "/",
			"nl-BE": "/",
			nl: "/",
			"x-default": "/",
		},
		// RSS-routes (worden door een ander team aangemaakt — link-rel verwijzing
		// staat hier al klaar zodat readers/aggregators ze auto-detecteren).
		types: {
			"application/rss+xml": [
				{ url: "/feed.xml", title: "Ondernemen in de Kempen — alle updates" },
				{ url: "/feed-nieuws.xml", title: "Ondernemen in de Kempen — nieuws" },
				{ url: "/feed-kennisbank.xml", title: "Ondernemen in de Kempen — kennisbank" },
			],
		},
	},
	openGraph: {
		type: "website",
		locale: "nl_NL",
		siteName: "Ondernemen in de Kempen",
		images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Ondernemen in de Kempen" }],
	},
	twitter: { card: "summary_large_image" },
	robots: {
		index: true,
		follow: true,
	},
	other: {
		"content-language": "nl-NL",
	},
};

export default function RootLayout({
	children,
}: {
	children: React.ReactNode;
}) {
	return (
		<html lang="nl">
			<body className="min-h-screen bg-white text-gray-900 antialiased">
				{children}
				<FeedbackButton />
				<WebVitalsBeacon />
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(ORG_WEBSITE_GRAPH) }}
				/>
			</body>
		</html>
	);
}
