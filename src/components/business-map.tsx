"use client";

import { useEffect, useRef, useState } from "react";

interface MapMarker {
	lat: number;
	lng: number;
	name: string;
	slug: string;
	city?: string;
}

interface BusinessMapProps {
	markers: MapMarker[];
	className?: string;
}

// Default center: Kempen region (Eersel area)
const DEFAULT_CENTER: [number, number] = [51.36, 5.28];
const DEFAULT_ZOOM = 11;

export default function BusinessMap({ markers, className = "" }: BusinessMapProps) {
	const mapRef = useRef<HTMLDivElement>(null);
	const [mounted, setMounted] = useState(false);

	useEffect(() => {
		setMounted(true);
	}, []);

	useEffect(() => {
		if (!mounted || !mapRef.current || markers.length === 0) return;

		let mapInstance: { remove: () => void } | null = null;

		(async () => {
			const L = await import("leaflet");

			if (!mapRef.current) return;

			const m = L.map(mapRef.current).setView(DEFAULT_CENTER, DEFAULT_ZOOM);
			mapInstance = m;

			L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
				attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
				maxZoom: 18,
			}).addTo(m);

			const icon = L.divIcon({
				html: '<svg viewBox="0 0 24 24" fill="none" stroke="#111827" stroke-width="2" width="24" height="24"><path stroke-linecap="round" stroke-linejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"/></svg>',
				className: "",
				iconSize: [24, 24],
				iconAnchor: [12, 24],
				popupAnchor: [0, -24],
			});

			const markerGroup = L.featureGroup();

			for (const mk of markers) {
				const href = mk.slug.startsWith("regio/") ? `/${mk.slug}` : `/bedrijvengids/${mk.slug}`;
				const popup = `<div class="text-sm"><a href="${href}" class="font-semibold text-gray-900 hover:underline">${mk.name}</a>${mk.city ? `<p class="text-gray-500">${mk.city}</p>` : ""}</div>`;
				L.marker([mk.lat, mk.lng], { icon }).bindPopup(popup).addTo(markerGroup);
			}

			markerGroup.addTo(m);

			if (markers.length > 1) {
				m.fitBounds(markerGroup.getBounds(), { padding: [40, 40] });
			} else {
				m.setView([markers[0].lat, markers[0].lng], 14);
			}
		})();

		return () => {
			mapInstance?.remove();
		};
	}, [mounted, markers]);

	if (markers.length === 0) {
		return (
			<div
				className={`flex items-center justify-center rounded-lg border border-gray-200 bg-gray-50 ${className}`}
			>
				<div className="text-center text-sm text-gray-400">
					<svg
						aria-hidden="true"
						className="mx-auto mb-2 h-8 w-8"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z"
						/>
					</svg>
					<p>Geen locatiegegevens beschikbaar</p>
				</div>
			</div>
		);
	}

	return <div ref={mapRef} className={`rounded-lg border border-gray-200 ${className}`} />;
}
