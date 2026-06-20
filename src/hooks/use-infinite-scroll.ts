"use client";

import { useCallback, useEffect, useRef, useState } from "react";

interface UseInfiniteScrollOptions {
	pageSize: number;
	totalCount: number;
	fetchUrl: string;
	startPage?: number;
}

export function useInfiniteScroll<T>({
	pageSize,
	totalCount,
	fetchUrl,
	startPage = 1,
}: UseInfiniteScrollOptions) {
	const [extraItems, setExtraItems] = useState<T[]>([]);
	const [page, setPage] = useState(startPage);
	const [loading, setLoading] = useState(false);
	const sentinelRef = useRef<HTMLDivElement>(null);

	const totalLoaded = startPage * pageSize + extraItems.length;
	const hasMore = totalLoaded < totalCount;

	const loadMore = useCallback(async () => {
		if (loading || !hasMore) return;
		setLoading(true);

		const nextPage = page + 1;
		const separator = fetchUrl.includes("?") ? "&" : "?";
		const url = `${fetchUrl}${separator}pagina=${nextPage}`;

		try {
			const res = await fetch(url);
			if (!res.ok) return;
			const data: { items: T[] } = await res.json();
			if (data.items.length === 0) return;
			setExtraItems((prev) => [...prev, ...data.items]);
			setPage(nextPage);
		} catch {
			// Don't increment page on error — next scroll will retry same page
		} finally {
			setLoading(false);
		}
	}, [loading, hasMore, page, fetchUrl]);

	useEffect(() => {
		const sentinel = sentinelRef.current;
		if (!sentinel) return;

		const observer = new IntersectionObserver(
			([entry]) => {
				if (entry.isIntersecting) {
					loadMore();
				}
			},
			{ rootMargin: "300px" },
		);

		observer.observe(sentinel);
		return () => observer.disconnect();
	}, [loadMore]);

	return { extraItems, loading, hasMore, sentinelRef };
}
