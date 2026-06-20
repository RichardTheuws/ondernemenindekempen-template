"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export function ProfileNavLink({
	href,
	icon,
	children,
}: {
	href: string;
	icon: ReactNode;
	children: ReactNode;
}) {
	const pathname = usePathname();
	const isActive = href === "/profiel" ? pathname === "/profiel" : pathname.startsWith(href);

	return (
		<Link
			href={href}
			className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-4 py-2.5 text-sm font-medium whitespace-nowrap transition-colors ${
				isActive ? "bg-[#0C7ABF] text-white" : "bg-gray-100 text-gray-700 active:bg-gray-200"
			}`}
		>
			{icon}
			{children}
		</Link>
	);
}
