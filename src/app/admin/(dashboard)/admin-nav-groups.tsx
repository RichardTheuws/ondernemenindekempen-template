"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

interface NavItem {
	href: string;
	label: string;
	badge?: number;
}

interface NavGroup {
	label: string;
	items: NavItem[];
}

export function AdminNavGroups({ groups }: { groups: NavGroup[] }) {
	const [openIndex, setOpenIndex] = useState<number | null>(null);
	const ref = useRef<HTMLDivElement>(null);

	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				setOpenIndex(null);
			}
		}
		if (openIndex !== null) {
			document.addEventListener("mousedown", handleClickOutside);
			return () => document.removeEventListener("mousedown", handleClickOutside);
		}
	}, [openIndex]);

	return (
		<div ref={ref} className="flex items-center gap-4">
			{groups.map((group, idx) => {
				const isOpen = openIndex === idx;
				const groupBadge = group.items.reduce((sum, item) => sum + (item.badge ?? 0), 0);

				return (
					<div key={group.label} className="relative">
						<button
							type="button"
							onClick={() => setOpenIndex(isOpen ? null : idx)}
							className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
						>
							{group.label}
							{groupBadge > 0 && (
								<span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
									{groupBadge}
								</span>
							)}
							<svg
								aria-hidden="true"
								className={`h-3.5 w-3.5 transition-transform ${isOpen ? "rotate-180" : ""}`}
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={1.5}
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M19.5 8.25l-7.5 7.5-7.5-7.5"
								/>
							</svg>
						</button>

						{isOpen && (
							<div className="absolute left-0 top-full z-50 mt-1 w-48 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
								{group.items.map((item) => (
									<Link
										key={item.href}
										href={item.href}
										className="flex items-center justify-between px-4 py-1.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900"
										onClick={() => setOpenIndex(null)}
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
						)}
					</div>
				);
			})}
		</div>
	);
}
