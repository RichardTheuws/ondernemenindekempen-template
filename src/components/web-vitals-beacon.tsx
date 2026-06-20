"use client";

import { useEffect } from "react";
import { type Metric, onCLS, onINP, onLCP, onTTFB } from "web-vitals";

// Client-side beacon dat LCP/INP/CLS/TTFB rapporteert aan /api/web-vitals.
// Per metric één POST. Bij navigatie wegnavigeren laat web-vitals automatisch
// pending values doorsturen via 'pagehide'. We gebruiken navigator.sendBeacon
// waar mogelijk (overleeft page-unload), fallback naar fetch met keepalive.

function send(metric: Metric): void {
	const body = JSON.stringify({
		path: typeof window !== "undefined" ? window.location.pathname : "/",
		metric: metric.name,
		value: metric.value,
		rating: metric.rating,
	});

	const url = "/api/web-vitals";

	// sendBeacon werkt het beste voor unload-scenarios — geen response nodig,
	// browser queued en stuurt op de achtergrond.
	if (typeof navigator !== "undefined" && typeof navigator.sendBeacon === "function") {
		try {
			const blob = new Blob([body], { type: "application/json" });
			if (navigator.sendBeacon(url, blob)) return;
		} catch {
			// fall through naar fetch
		}
	}

	// fetch keepalive: blijft staan als de pagina unload.
	try {
		void fetch(url, {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			body,
			keepalive: true,
		});
	} catch {
		// fire-and-forget — geen UI-blocking
	}
}

export function WebVitalsBeacon(): null {
	useEffect(() => {
		onLCP(send);
		onINP(send);
		onCLS(send);
		onTTFB(send);
	}, []);
	return null;
}
