"use client";

import { useEffect, useState } from "react";

const POLL_INTERVAL = 30000; // 30 seconds

export default function UnreadBadge() {
	const [count, setCount] = useState(0);

	useEffect(() => {
		let mounted = true;

		async function fetchCount() {
			try {
				const res = await fetch("/api/berichten/unread-count");
				if (res.ok) {
					const data = await res.json();
					if (mounted) setCount(data.unreadCount ?? 0);
				}
			} catch {
				// Silently ignore fetch errors
			}
		}

		fetchCount();
		const interval = setInterval(fetchCount, POLL_INTERVAL);

		return () => {
			mounted = false;
			clearInterval(interval);
		};
	}, []);

	if (count <= 0) return null;

	return (
		<output
			aria-live="polite"
			aria-label={`${count} ongelezen ${count === 1 ? "bericht" : "berichten"}`}
			className="absolute -top-1 -right-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white"
		>
			{count > 99 ? "99+" : count}
		</output>
	);
}
