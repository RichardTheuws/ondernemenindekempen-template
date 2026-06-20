"use client";

import Link from "next/link";
import { useState } from "react";

interface NavItem {
	href: string;
	label: string;
	badge?: number;
}

interface NavGroup {
	label: string;
	items: NavItem[];
}

export function AdminMobileMenu({
	directItems,
	navGroups,
}: { directItems: NavItem[]; navGroups: NavGroup[] }) {
	const [open, setOpen] = useState(false);
	const allItems = [...directItems, ...navGroups.flatMap((g) => g.items)];
	const totalBadge = allItems.reduce((sum, item) => sum + (item.badge ?? 0), 0);

	return (
		<div className="lg:hidden">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				className="relative text-gray-500 hover:text-gray-900"
				aria-label="Menu openen"
			>
				<svg
					aria-hidden="true"
					className="h-6 w-6"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					{open ? (
						<path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
					) : (
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M3.75 6.75h16.5M3.75 12h16.5m-16.5 5.25h16.5"
						/>
					)}
				</svg>
				{totalBadge > 0 && (
					<span className="absolute -top-1 -right-1 inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
						{totalBadge}
					</span>
				)}
			</button>

			{open && (
				<div className="absolute right-0 top-14 z-50 w-56 border border-gray-200 bg-white shadow-lg">
					<nav className="flex flex-col py-2">
						{directItems.map((item) => (
							<Link
								key={item.href}
								href={item.href}
								className="flex items-center justify-between px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900"
								onClick={() => setOpen(false)}
							>
								{item.label}
								{item.badge !== undefined && item.badge > 0 && (
									<span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
										{item.badge}
									</span>
								)}
							</Link>
						))}
						{navGroups.map((group) => (
							<div key={group.label}>
								<div className="my-1 border-t border-gray-100" />
								<span className="block px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
									{group.label}
								</span>
								{group.items.map((item) => (
									<Link
										key={item.href}
										href={item.href}
										className="flex items-center justify-between px-4 py-2 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900"
										onClick={() => setOpen(false)}
									>
										{item.label}
										{item.badge !== undefined && item.badge > 0 && (
											<span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
												{item.badge}
											</span>
										)}
									</Link>
								))}
							</div>
						))}
					</nav>
				</div>
			)}
		</div>
	);
}
