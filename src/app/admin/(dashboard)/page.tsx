import { ensureYesterdayAggregated } from "@/lib/analytics";
import { db, sqlite } from "@/lib/db";
import { articles, businesses, categories, subscribers } from "@/lib/db/schema";
import { count, eq } from "drizzle-orm";
import Link from "next/link";

export default async function AdminDashboardPage() {
	// Ensure yesterday's analytics are aggregated
	try {
		ensureYesterdayAggregated();
	} catch {
		// Analytics tables might not exist yet
	}

	const [
		totalBusinesses,
		activeBusinesses,
		pendingBusinesses,
		archivedBusinesses,
		totalCategories,
		activeSubscribers,
		totalArticles,
	] = await Promise.all([
		db.select({ count: count() }).from(businesses).get(),
		db.select({ count: count() }).from(businesses).where(eq(businesses.status, "active")).get(),
		db.select({ count: count() }).from(businesses).where(eq(businesses.status, "pending")).get(),
		db.select({ count: count() }).from(businesses).where(eq(businesses.status, "archived")).get(),
		db.select({ count: count() }).from(categories).get(),
		db.select({ count: count() }).from(subscribers).where(eq(subscribers.status, "active")).get(),
		db.select({ count: count() }).from(articles).get(),
	]);

	// Views today from analytics
	let viewsToday = 0;
	try {
		const todayStart = Math.floor(
			new Date(new Date().toISOString().split("T")[0]).getTime() / 1000,
		);
		const result = sqlite
			.prepare("SELECT COUNT(*) as count FROM page_views WHERE created_at >= ?")
			.get(todayStart) as { count: number } | undefined;
		viewsToday = result?.count ?? 0;
	} catch {
		// Analytics table might not exist
	}

	// Pending claims count
	let pendingClaims = 0;
	try {
		const result = sqlite
			.prepare("SELECT COUNT(*) as count FROM claims WHERE status = 'pending'")
			.get() as { count: number } | undefined;
		pendingClaims = result?.count ?? 0;
	} catch {
		// Claims table might not exist
	}

	const stats = [
		{ label: "Totaal bedrijven", value: totalBusinesses?.count ?? 0, href: "/admin/bedrijven" },
		{
			label: "Actief",
			value: activeBusinesses?.count ?? 0,
			href: "/admin/bedrijven?status=active",
		},
		{ label: "In afwachting", value: pendingBusinesses?.count ?? 0, href: "/admin/aanmeldingen" },
		{
			label: "Gearchiveerd",
			value: archivedBusinesses?.count ?? 0,
			href: "/admin/bedrijven?status=archived",
		},
		{ label: "Categorieen", value: totalCategories?.count ?? 0 },
		{ label: "Abonnees", value: activeSubscribers?.count ?? 0, href: "/admin/abonnees" },
		{ label: "Kennisbank", value: totalArticles?.count ?? 0, href: "/admin/kennisbank" },
		{ label: "Views vandaag", value: viewsToday, href: "/admin/statistieken" },
	];

	// Recent pending businesses
	const recentPending = db
		.select({
			id: businesses.id,
			name: businesses.name,
			city: businesses.city,
			createdAt: businesses.createdAt,
		})
		.from(businesses)
		.where(eq(businesses.status, "pending"))
		.orderBy(businesses.createdAt)
		.limit(5)
		.all();

	return (
		<div className="space-y-8">
			<h1 className="text-2xl font-bold text-gray-900">Dashboard</h1>

			{/* Stats grid */}
			<div className="grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
				{stats.map((stat) => (
					<div key={stat.label} className="rounded-lg border border-gray-200 bg-white p-4">
						{stat.href ? (
							<Link href={stat.href} className="block">
								<p className="text-xs text-gray-500">{stat.label}</p>
								<p className="mt-1 text-2xl font-bold text-gray-900">{stat.value}</p>
							</Link>
						) : (
							<>
								<p className="text-xs text-gray-500">{stat.label}</p>
								<p className="mt-1 text-2xl font-bold text-gray-900">{stat.value}</p>
							</>
						)}
					</div>
				))}
			</div>

			{/* Pending claims alert */}
			{pendingClaims > 0 && (
				<div className="rounded-lg border border-yellow-200 bg-yellow-50 p-4">
					<div className="flex items-center justify-between">
						<p className="text-sm text-yellow-800">
							<span className="font-semibold">{pendingClaims}</span> openstaande claim(s) wachten op
							beoordeling
						</p>
						<Link href="/admin/claims" className="text-sm font-medium text-yellow-800 underline">
							Bekijken
						</Link>
					</div>
				</div>
			)}

			{/* Recent pending */}
			{recentPending.length > 0 && (
				<div>
					<div className="flex items-center justify-between">
						<h2 className="text-lg font-semibold text-gray-900">Recente aanmeldingen</h2>
						<Link href="/admin/aanmeldingen" className="text-sm text-gray-600 hover:text-gray-900">
							Alle bekijken
						</Link>
					</div>
					<div className="mt-4 overflow-hidden rounded-lg border border-gray-200 bg-white">
						<table className="min-w-full divide-y divide-gray-200">
							<thead className="bg-gray-50">
								<tr>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
										Bedrijf
									</th>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
										Plaats
									</th>
									<th className="px-4 py-3 text-left text-xs font-medium uppercase text-gray-500">
										Datum
									</th>
								</tr>
							</thead>
							<tbody className="divide-y divide-gray-200">
								{recentPending.map((b) => (
									<tr key={b.id}>
										<td className="px-4 py-3 text-sm text-gray-900">{b.name}</td>
										<td className="px-4 py-3 text-sm text-gray-500">{b.city ?? "-"}</td>
										<td className="px-4 py-3 text-sm text-gray-500">
											{b.createdAt ? new Date(b.createdAt).toLocaleDateString("nl-NL") : "-"}
										</td>
									</tr>
								))}
							</tbody>
						</table>
					</div>
				</div>
			)}

			{/* Quick links */}
			<div className="flex flex-wrap gap-4">
				<Link
					href="/admin/aanmeldingen"
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
				>
					Aanmeldingen beheren
				</Link>
				<Link
					href="/admin/bedrijven"
					className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Bedrijven beheren
				</Link>
				<Link
					href="/admin/claims"
					className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Claims beheren
				</Link>
				<Link
					href="/admin/statistieken"
					className="rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Statistieken
				</Link>
			</div>
		</div>
	);
}
