"use client";

import { useEffect, useState } from "react";

interface ShareButtonProps {
	title: string;
	text?: string;
	url: string;
	className?: string;
}

export default function ShareButton({ title, text, url, className }: ShareButtonProps) {
	const [mounted, setMounted] = useState(false);
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	if (!mounted) return null;

	async function handleShare() {
		if (navigator.share) {
			try {
				await navigator.share({ title, text, url });
			} catch {
				// User cancelled or share failed silently
			}
		} else {
			try {
				await navigator.clipboard.writeText(url);
				setCopied(true);
				setTimeout(() => setCopied(false), 2000);
			} catch {
				// Clipboard API not available
			}
		}
	}

	return (
		<div className={`relative inline-flex ${className ?? ""}`}>
			<button
				type="button"
				onClick={handleShare}
				className="inline-flex items-center gap-1.5 rounded-md border border-gray-200 bg-white px-3 py-1.5 text-sm text-gray-600 transition-colors hover:bg-gray-50 hover:text-gray-900"
				aria-label="Deel deze pagina"
			>
				<svg
					className="h-4 w-4"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
					aria-hidden="true"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						d="M9 8.25H7.5a2.25 2.25 0 0 0-2.25 2.25v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25H15m0-3-3-3m0 0-3 3m3-3V15"
					/>
				</svg>
				Delen
			</button>
			{copied && (
				<span className="absolute -top-8 left-1/2 -translate-x-1/2 whitespace-nowrap rounded bg-gray-900 px-2 py-1 text-xs text-white">
					Gekopieerd!
				</span>
			)}
		</div>
	);
}
