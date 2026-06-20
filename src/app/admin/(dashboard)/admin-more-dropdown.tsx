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

export function AdminMoreDropdown({ groups }: { groups: NavGroup[] }) {
	const [open, setOpen] = useState(false);
	const ref = useRef<HTMLDivElement>(null);
	const totalBadge = groups.reduce(
		(sum, group) => sum + group.items.reduce((s, item) => s + (item.badge ?? 0), 0),
		0,
	);

	useEffect(() => {
		function handleClickOutside(e: MouseEvent) {
			if (ref.current && !ref.current.contains(e.target as Node)) {
				setOpen(false);
			}
		}
		if (open) {
			document.addEventListener("mousedown", handleClickOutside);
			return () => document.removeEventListener("mousedown", handleClickOutside);
		}
	}, [open]);

	return (
		<div ref={ref} className="relative">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				className="flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
			>
				Meer
				{totalBadge > 0 && (
					<span className="inline-flex h-4 min-w-[1rem] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white">
						{totalBadge}
					</span>
				)}
				<svg
					aria-hidden="true"
					className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
				</svg>
			</button>

			{open && (
				<div className="absolute right-0 top-full z-50 mt-1 w-48 rounded-md border border-gray-200 bg-white py-1 shadow-lg">
					{groups.map((group, idx) => (
						<div key={group.label}>
							{idx > 0 && <div className="my-1 border-t border-gray-100" />}
							<span className="block px-4 py-1 text-[10px] font-semibold uppercase tracking-wider text-gray-400">
								{group.label}
							</span>
							{group.items.map((item) => (
								<Link
									key={item.href}
									href={item.href}
									className="flex items-center justify-between px-4 py-1.5 text-sm text-gray-600 hover:bg-gray-50 hover:text-gray-900"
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
				</div>
			)}
		</div>
	);
}
