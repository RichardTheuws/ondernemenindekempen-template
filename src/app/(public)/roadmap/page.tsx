import RoadmapBoard from "@/components/roadmap-board";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import type { RoadmapItem, RoadmapListResponse } from "@/lib/roadmap/types";
import type { Metadata } from "next";
import { headers } from "next/headers";

const description =
	"Bepaal mee wat we aan Ondernemen in de Kempen bouwen. Stem anoniem op ideeën, plannen en features — één klik, geen account nodig.";

export const metadata: Metadata = {
	title: "Roadmap — help mee bepalen wat we bouwen",
	description,
	alternates: { canonical: "/roadmap" },
	robots: { index: true, follow: true },
	openGraph: {
		title: "Roadmap — Ondernemen in de Kempen",
		description,
		url: `${SITE_URL}/roadmap`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/og-homepage.webp`,
				width: 1200,
				height: 630,
				alt: "Roadmap Ondernemen in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Roadmap — Ondernemen in de Kempen",
		description,
		images: [`${SITE_URL}/uploads/pages/og-homepage.webp`],
	},
};

/**
 * Fetch roadmap data from our own API. We use an absolute URL built from the
 * host header so this works both under `next build` and at request time. If
 * the API agent has not yet shipped /api/roadmap, we fall back to an empty
 * list rather than crashing the page — the UI shows a friendly placeholder.
 */
async function fetchRoadmap(): Promise<RoadmapListResponse> {
	try {
		const h = await headers();
		const host = h.get("host") ?? "www.ondernemenindekempen.nl";
		const proto = host.startsWith("localhost") ? "http" : "https";
		// status=all so the client can show the "Ideeën" filter chip; the API
		// defaults to planned,in_progress,live otherwise.
		const res = await fetch(`${proto}://${host}/api/roadmap?status=all`, { cache: "no-store" });
		if (!res.ok) throw new Error(`status ${res.status}`);
		return (await res.json()) as RoadmapListResponse;
	} catch {
		return { items: [] as RoadmapItem[], totalVotes: 0 };
	}
}

export default async function RoadmapPage() {
	await trackPageView("/roadmap");
	const data = await fetchRoadmap();

	return (
		<div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
			<div className="flex items-center gap-2 text-gray-500 text-sm">
				<span aria-hidden="true">🧭</span>
				<span>Samen bouwen</span>
			</div>
			<h1 className="mt-2 font-bold text-3xl text-gray-900 tracking-tight">
				Help mee bepalen wat we bouwen
			</h1>
			<p className="mt-4 text-gray-700 text-lg">
				Ondernemen in de Kempen is gratis, non-profit en wordt stap voor stap in het openbaar
				gebouwd. Op deze pagina zie je wat we van plan zijn, wat we al bouwen en wat er nog in de
				ideeënbak zit. Eén klik is genoeg om te stemmen — we gebruiken je stem om keuzes te maken.
			</p>

			<RoadmapBoard initialItems={data.items} initialTotalVotes={data.totalVotes} />
		</div>
	);
}
