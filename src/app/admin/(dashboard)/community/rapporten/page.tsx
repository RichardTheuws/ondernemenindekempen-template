import ReportsModQueue from "@/app/admin/(dashboard)/community/rapporten/reports-mod-queue";
import { validateSession } from "@/lib/auth";
import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Community-rapporten | Admin",
	robots: { index: false, follow: false },
};

type PageProps = {
	searchParams: Promise<{ status?: string }>;
};

export default async function CommunityReportsAdminPage({ searchParams }: PageProps) {
	const session = await validateSession();
	if (!session) redirect("/admin/login");

	const params = await searchParams;
	const statusFilter = params.status === "all" ? "all" : "open";

	// Note: we reuse the mod-queue API for data fetching from the client, but
	// also do an SSR-count so the filter-bar shows totals immediately.
	const statusCounts = sqlite
		.prepare("SELECT status, COUNT(*) AS n FROM content_reports GROUP BY status")
		.all() as Array<{ status: string; n: number }>;
	const countMap = new Map(statusCounts.map((c) => [c.status, c.n]));
	const openCount = (countMap.get("open") ?? 0) + (countMap.get("under_review") ?? 0);
	const totalCount = statusCounts.reduce((sum, c) => sum + c.n, 0);

	return (
		<section>
			<nav aria-label="Paden" className="mb-3 text-xs text-gray-500">
				<Link href="/admin" className="hover:text-gray-700">
					Admin
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">Community-rapporten</span>
			</nav>
			<header className="mb-6">
				<h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Community-rapporten</h1>
				<p className="mt-1 text-sm text-gray-600">
					Open meldingen uit de community en V&A. Verborgen content zit achter de resolve-knoppen.
				</p>
			</header>
			<div className="mb-4 flex gap-2" aria-label="Status-filter">
				<Link
					href="/admin/community/rapporten"
					className={`rounded-full border px-3 py-1.5 text-sm ${
						statusFilter === "open"
							? "border-[#0C7ABF] bg-[#0C7ABF] text-white"
							: "border-gray-300 bg-white text-gray-700"
					}`}
				>
					Openstaand ({openCount})
				</Link>
				<Link
					href="/admin/community/rapporten?status=all"
					className={`rounded-full border px-3 py-1.5 text-sm ${
						statusFilter === "all"
							? "border-[#0C7ABF] bg-[#0C7ABF] text-white"
							: "border-gray-300 bg-white text-gray-700"
					}`}
				>
					Alle ({totalCount})
				</Link>
			</div>
			<ReportsModQueue initialStatus={statusFilter} />
		</section>
	);
}
