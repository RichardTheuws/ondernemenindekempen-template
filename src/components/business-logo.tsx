"use client";

import Image from "next/image";
import { useState } from "react";

interface BusinessLogoProps {
	src: string | null;
	alt: string;
	size?: number;
	name?: string;
	category?: string;
}

// Category-inspired color palette for letter avatars
const CATEGORY_COLORS: Record<string, string> = {
	agrosector: "#4D7C0F", // lime-700 (earthy green)
	bouwnijverheid: "#B45309", // amber-700 (construction orange)
	detailhandel: "#BE185D", // pink-700 (retail magenta)
	groothandel: "#1D4ED8", // blue-700
	horeca: "#EA580C", // orange-600 (warm hospitality)
	industrie: "#4338CA", // indigo-700
	kinderopvang: "#0D9488", // teal-600
	kunst: "#7C3AED", // violet-600
	onderwijs: "#0284C7", // sky-600
	vervoer: "#DC2626", // red-600
	zakelijke: "#0C7ABF", // brand blue
	zorg: "#059669", // emerald-600
};

// Map a category name to a color from the palette
function getCategoryColor(category?: string): string {
	if (!category) return "#6B7280"; // gray-500 fallback
	const key = Object.keys(CATEGORY_COLORS).find((k) => category.toLowerCase().includes(k));
	return key ? CATEGORY_COLORS[key] : "#6B7280";
}

export default function BusinessLogo({ src, alt, size = 80, name, category }: BusinessLogoProps) {
	const [failed, setFailed] = useState(false);

	if (!src || failed) {
		// If we have a name, show initial letter avatar
		if (name) {
			const initial = name.charAt(0).toUpperCase();
			const bgColor = getCategoryColor(category);
			const fontSize = size <= 48 ? "text-lg" : size <= 64 ? "text-xl" : "text-2xl";
			return (
				<div
					className={`flex h-full w-full items-center justify-center rounded-md ${fontSize} font-semibold text-white`}
					style={{ backgroundColor: bgColor }}
					aria-hidden="true"
				>
					{initial}
				</div>
			);
		}

		// Fallback: building icon (for cases where name is not provided)
		const iconSize = size <= 48 ? "h-6 w-6" : "h-10 w-10";
		return (
			<svg
				aria-hidden="true"
				className={`${iconSize} text-gray-400`}
				fill="none"
				viewBox="0 0 24 24"
				strokeWidth={1.5}
				stroke="currentColor"
			>
				<path
					strokeLinecap="round"
					strokeLinejoin="round"
					d="M2.25 21h19.5m-18-18v18m10.5-18v18m6-13.5V21M6.75 6.75h.75m-.75 3h.75m-.75 3h.75m3-6h.75m-.75 3h.75m-.75 3h.75M6.75 21v-3.375c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21M3 3h12m-.75 4.5H21m-3.75 3H21m-3.75 3H21"
				/>
			</svg>
		);
	}

	return (
		<Image
			src={src}
			alt={alt}
			width={size}
			height={size}
			className="h-full w-full object-contain"
			onError={() => setFailed(true)}
		/>
	);
}
