import Link from "next/link";

type Tab = "eigen" | "edge" | "performance" | "zoekvindbaarheid";

const TABS: Array<{ key: Tab; href: string; label: string; subtitle: string }> = [
	{
		key: "eigen",
		href: "/admin/statistieken",
		label: "Eigen analytics",
		subtitle: "Server-side, hash-based, 90d retentie",
	},
	{
		key: "edge",
		href: "/admin/statistieken/edge",
		label: "Cloudflare edge",
		subtitle: "Alle requests vóór de tunnel",
	},
	{
		key: "performance",
		href: "/admin/statistieken/performance",
		label: "Performance",
		subtitle: "Web Vitals (LCP, INP, CLS, TTFB)",
	},
	{
		key: "zoekvindbaarheid",
		href: "/admin/statistieken/zoekvindbaarheid",
		label: "Zoekvindbaarheid",
		subtitle: "Google Search Console + Bing",
	},
];

export function StatistiekenTabs({ current }: { current: Tab }): React.ReactElement {
	return (
		<nav className="flex flex-wrap gap-1 rounded-lg border border-gray-200 bg-gray-50 p-1">
			{TABS.map((tab) => {
				const active = tab.key === current;
				return (
					<Link
						key={tab.key}
						href={tab.href}
						className={`flex-1 min-w-[180px] rounded-md px-4 py-2.5 text-sm transition ${
							active
								? "bg-white text-gray-900 shadow-sm ring-1 ring-gray-200"
								: "text-gray-600 hover:bg-white/60 hover:text-gray-900"
						}`}
					>
						<div className="font-medium">{tab.label}</div>
						<div className="mt-0.5 text-xs text-gray-500">{tab.subtitle}</div>
					</Link>
				);
			})}
		</nav>
	);
}
