import { readFileSync } from "node:fs";
import type { NextConfig } from "next";

const appVersion = readFileSync("VERSION", "utf-8").trim();

const nextConfig: NextConfig = {
	output: "standalone",
	poweredByHeader: false,
	// Canonical form: no trailing slash. Next.js' default; expliciet hier zodat
	// het beleid zichtbaar is. /foo/ → 308 /foo wordt automatisch gehandeld.
	trailingSlash: false,
	images: {
		remotePatterns: [
			{
				protocol: "https",
				hostname: "www.ondernemenindekempen.nl",
			},
		],
		// Allow SVG logos for AI tool cards (files are first-party in public/uploads/ai-logos/)
		dangerouslyAllowSVG: true,
		contentDispositionType: "attachment",
		contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
	},
	env: {
		APP_VERSION: appVersion,
	},
	async redirects() {
		return [
			// Non-www → www redirect
			{
				source: "/:path*",
				has: [{ type: "host", value: "ondernemenindekempen.nl" }],
				destination: "https://www.ondernemenindekempen.nl/:path*",
				permanent: true,
			},
			// Old WP category URLs → new category pages
			{
				source: "/category/:slug",
				destination: "/categorie/:slug",
				permanent: true,
			},
			{
				source: "/category/:parent/:slug",
				destination: "/categorie/:slug",
				permanent: true,
			},
			// Old WP static pages
			{
				source: "/de-website",
				destination: "/over-ons",
				permanent: true,
			},
			{
				source: "/bedrijvengids/aanmelden-bedrijf",
				destination: "/aanmelden",
				permanent: true,
			},
			// Old WP tag pages
			{
				source: "/tag/:slug",
				destination: "/bedrijvengids",
				permanent: true,
			},
			// Old WP pagination
			{
				source: "/page/:num(\\d+)",
				destination: "/bedrijvengids",
				permanent: true,
			},
			{
				source: "/bedrijvengids/page/:num(\\d+)",
				destination: "/bedrijvengids",
				permanent: true,
			},
			// Old WP author pages
			{
				source: "/author/:slug",
				destination: "/over-ons",
				permanent: true,
			},
			// Peel-gemeenten horen niet bij de Kempen (zie reference_oidk_technical_gotchas.md
			// "Peel != Kempen"). Google indexeert deze 5 URLs als low-quality — redirect
			// naar /regio overzicht.
			{ source: "/regio/asten", destination: "/regio", permanent: true },
			{ source: "/regio/deurne", destination: "/regio", permanent: true },
			{ source: "/regio/gemert-bakel", destination: "/regio", permanent: true },
			{ source: "/regio/laarbeek", destination: "/regio", permanent: true },
			{ source: "/regio/someren", destination: "/regio", permanent: true },
			// Business slug-duplicates (Sprint B audit 2026-05-20):
			// zelfde KvK, twee slugs in DB. Redirect verliezer → winnaar.
			{
				source: "/bedrijvengids/analyst-ict-more",
				destination: "/bedrijvengids/analyst-ict",
				permanent: true,
			},
			{
				source: "/bedrijvengids/webbees",
				destination: "/bedrijvengids/weprovide",
				permanent: true,
			},
			{
				source: "/bedrijvengids/kapperzzz-2",
				destination: "/bedrijvengids/kapperzzz",
				permanent: true,
			},
			// E1-audit 2026-05-29: 3 nieuwe same-KvK duplicate slugs uit GSC-data
			{
				source: "/bedrijvengids/schippers-bladel-bv-2",
				destination: "/bedrijvengids/schippers-bladel-bv",
				permanent: true,
			},
			{
				source: "/bedrijvengids/baold-2",
				destination: "/bedrijvengids/baold",
				permanent: true,
			},
			{
				source: "/bedrijvengids/goethart-consultancy-mediation-2",
				destination: "/bedrijvengids/goethart-consultancy-mediation",
				permanent: true,
			},
		];
	},
	async rewrites() {
		return {
			// afterFiles: runs after static files are checked — serves runtime uploads via API proxy
			afterFiles: [
				{
					source: "/uploads/:path*",
					destination: "/api/uploads/:path*",
				},
			],
			// Old WP business posts lived at /{slug}/ — rewrite to /bedrijvengids/{slug}
			fallback: [
				{
					source: "/:slug",
					destination: "/bedrijvengids/:slug",
				},
			],
		};
	},
	async headers() {
		return [
			{
				source: "/(.*)",
				headers: [
					{
						key: "Content-Security-Policy",
						value: [
							"default-src 'self'",
							"script-src 'self' 'unsafe-inline'",
							"style-src 'self' 'unsafe-inline'",
							"img-src 'self' data: blob: https:",
							"font-src 'self'",
							"connect-src 'self'",
							"frame-src 'none'",
							"object-src 'none'",
							"base-uri 'self'",
						].join("; "),
					},
					{
						key: "X-Content-Type-Options",
						value: "nosniff",
					},
					{
						key: "Referrer-Policy",
						value: "strict-origin-when-cross-origin",
					},
					{
						key: "X-Frame-Options",
						value: "SAMEORIGIN",
					},
					{
						key: "Strict-Transport-Security",
						value: "max-age=63072000; includeSubDomains; preload",
					},
					// Lock down powerful browser features. camera/microphone/payment/usb
					// are fully denied — we never use them. geolocation is allowed
					// same-origin only (self) so a future "bedrijven bij mij in de buurt"
					// feature can request the visitor's location without a config change;
					// third parties still can't. browsing-topics opt-out reinforces our
					// no-adtech privacy stance.
					{
						key: "Permissions-Policy",
						value:
							"geolocation=(self), camera=(), microphone=(), payment=(), usb=(), browsing-topics=()",
					},
					// Advertise the RSS feeds via HTTP Link header so feed readers and
					// AI agents can auto-discover them without parsing the HTML <head>.
					{
						key: "Link",
						// HTTP header values must be ASCII (latin-1) — no em-dash here or
						// Node throws ERR_INVALID_CHAR on every response. Use a hyphen.
						value: [
							'</feed.xml>; rel="alternate"; type="application/rss+xml"; title="Ondernemen in de Kempen - alle updates"',
							'</feed-nieuws.xml>; rel="alternate"; type="application/rss+xml"; title="Ondernemen in de Kempen - nieuws"',
							'</feed-kennisbank.xml>; rel="alternate"; type="application/rss+xml"; title="Ondernemen in de Kempen - kennisbank"',
						].join(", "),
					},
				],
			},
			// Preview-routes (token-protected gastpost previews) mogen nooit
			// indexeerbaar zijn en niet gecached door Cloudflare Tunnel of
			// browser. Aanvulling op robots.ts disallow.
			{
				source: "/preview/:path*",
				headers: [
					{ key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet" },
					{ key: "Cache-Control", value: "no-store, no-cache, must-revalidate" },
				],
			},
		];
	},
};

export default nextConfig;
