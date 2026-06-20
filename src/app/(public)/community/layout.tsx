import Link from "next/link";
import type { ReactNode } from "react";

/**
 * Community-layout: biedt sidebar met pillar-navigatie op desktop,
 * breadcrumb-strip bovenin, en geeft `children` vrij voor page-content.
 *
 * Mobile: sidebar wordt een horizontale chip-bar onder de header.
 *
 * Pages hieronder declareren zelf `export const dynamic = "force-dynamic"`.
 */
export default function CommunityLayout({ children }: { children: ReactNode }) {
	return (
		<div className="bg-[#FAFAF8] pb-12">
			<div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
				<nav aria-label="Paden" className="pt-4 text-xs text-gray-500">
					<Link href="/" className="hover:text-gray-700">
						Home
					</Link>
					<span className="mx-2" aria-hidden="true">
						›
					</span>
					<Link href="/community" className="font-medium text-gray-700 hover:text-gray-900">
						Community
					</Link>
				</nav>
				<div className="mt-2 flex flex-col gap-6 py-4 lg:flex-row">
					<aside className="lg:w-64 lg:shrink-0">
						<CategoryNav />
					</aside>
					<div className="min-w-0 flex-1">{children}</div>
				</div>
			</div>
		</div>
	);
}

/**
 * Sidebar met pillars. Client-rendered fetch via API-categories endpoint
 * zou mooier zijn, maar voor Sprint 4a houden we het statisch gelabeld
 * zodat de layout rustig en voorspelbaar is. Pillar-links wijzen naar
 * `/community/[categorie-slug]` voor de eerste categorie; bij mobile stacken
 * we de links.
 */
function CategoryNav() {
	const pillars: Array<{ label: string; href: string }> = [
		{ label: "Community", href: "/community" },
		{ label: "Vakgebied", href: "/community?pillar=vakgebied" },
		{ label: "Grensregio", href: "/community?pillar=crossborder" },
		{ label: "Regio", href: "/community?pillar=regio" },
		{ label: "Hulp & uitleg", href: "/community?pillar=help" },
	];
	return (
		<nav aria-label="Pillars" className="rounded-lg border border-gray-200 bg-white p-3">
			<h2 className="mb-2 text-xs font-semibold uppercase tracking-wide text-gray-500">
				Onderwerpen
			</h2>
			<ul className="space-y-1">
				{pillars.map((p) => (
					<li key={p.href}>
						<Link
							href={p.href}
							className="block rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50 hover:text-gray-900"
						>
							{p.label}
						</Link>
					</li>
				))}
			</ul>
			<div className="mt-3 border-t border-gray-100 pt-3">
				<Link
					href="/community/mijn-abonnementen"
					className="block rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
				>
					Mijn abonnementen
				</Link>
				<Link
					href="/community/zoek"
					className="block rounded-md px-2 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
				>
					Zoek
				</Link>
			</div>
		</nav>
	);
}
