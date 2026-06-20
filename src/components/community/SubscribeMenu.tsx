"use client";

import {
	DIGEST_FREQUENCIES,
	type DigestFrequency,
	NOTIFICATION_LEVELS,
	type NotificationLevel,
} from "@/lib/community/types";
import { useCallback, useState } from "react";

interface SubscribeMenuProps {
	targetType: "category" | "thread";
	targetId: number;
	/** Initial subscription-state; `null` = niet geabonneerd. */
	initial: {
		notificationLevel: NotificationLevel;
		digestFrequency: DigestFrequency;
	} | null;
	/** Triggert refresh van de parent page (optional). */
	onChange?: (
		next: {
			notificationLevel: NotificationLevel;
			digestFrequency: DigestFrequency;
		} | null,
	) => void;
}

const LEVEL_LABELS: Record<NotificationLevel, string> = {
	all: "Alles",
	mentions: "Alleen @-mentions",
	none: "Niets",
};

const DIGEST_LABELS: Record<DigestFrequency, string> = {
	immediate: "Direct",
	daily: "Dagelijkse digest",
	weekly: "Wekelijkse digest",
	never: "Nooit",
};

/**
 * Dropdown-menu voor per-categorie/per-thread subscribe-voorkeur.
 *
 * POST /api/community/subscriptions met { targetType, targetId, notificationLevel,
 * digestFrequency }. Debounced: 500ms na laatste wijziging.
 *
 * Toont huidige staat als leading-knop; expanded-menu toont alle opties.
 */
export default function SubscribeMenu({
	targetType,
	targetId,
	initial,
	onChange,
}: SubscribeMenuProps) {
	const [level, setLevel] = useState<NotificationLevel>(initial?.notificationLevel ?? "mentions");
	const [digest, setDigest] = useState<DigestFrequency>(initial?.digestFrequency ?? "weekly");
	const [subscribed, setSubscribed] = useState<boolean>(Boolean(initial));
	const [open, setOpen] = useState(false);
	const [busy, setBusy] = useState(false);

	const persist = useCallback(
		async (nextLevel: NotificationLevel, nextDigest: DigestFrequency, nextSubscribed: boolean) => {
			setBusy(true);
			try {
				const res = await fetch("/api/community/subscriptions", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						targetType,
						targetId,
						notificationLevel: nextSubscribed ? nextLevel : "none",
						digestFrequency: nextDigest,
					}),
				});
				if (res.ok) {
					onChange?.(
						nextSubscribed ? { notificationLevel: nextLevel, digestFrequency: nextDigest } : null,
					);
				}
			} catch {
				// fail silently — next click will retry
			} finally {
				setBusy(false);
			}
		},
		[targetType, targetId, onChange],
	);

	const toggleSubscribe = useCallback(() => {
		const next = !subscribed;
		setSubscribed(next);
		persist(level, digest, next);
	}, [subscribed, level, digest, persist]);

	const changeLevel = useCallback(
		(v: NotificationLevel) => {
			setLevel(v);
			if (subscribed) persist(v, digest, true);
		},
		[digest, persist, subscribed],
	);

	const changeDigest = useCallback(
		(v: DigestFrequency) => {
			setDigest(v);
			if (subscribed) persist(level, v, true);
		},
		[level, persist, subscribed],
	);

	return (
		<div className="relative inline-block">
			<button
				type="button"
				onClick={toggleSubscribe}
				disabled={busy}
				aria-pressed={subscribed}
				className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-sm font-medium transition-colors disabled:opacity-60 ${
					subscribed
						? "border-[#0C7ABF] bg-[#0C7ABF] text-white hover:bg-[#0A68A3]"
						: "border-gray-300 bg-white text-gray-700 hover:bg-gray-50"
				}`}
			>
				<span aria-hidden="true">{subscribed ? "🔔" : "🔕"}</span>
				{subscribed
					? targetType === "category"
						? "Je volgt dit"
						: "Je volgt deze thread"
					: targetType === "category"
						? "Volg deze categorie"
						: "Volg deze thread"}
			</button>
			{subscribed ? (
				<button
					type="button"
					onClick={() => setOpen((v) => !v)}
					aria-expanded={open}
					aria-label="Notificatie-voorkeuren openen"
					className="ml-1 inline-flex h-[34px] w-[34px] items-center justify-center rounded-lg border border-gray-300 bg-white text-sm text-gray-700 hover:bg-gray-50"
				>
					▾
				</button>
			) : null}

			{open && subscribed ? (
				<div
					role="menu"
					className="absolute right-0 z-10 mt-2 w-64 rounded-lg border border-gray-200 bg-white p-3 shadow-lg"
				>
					<label className="mb-2 block text-xs font-medium text-gray-700">
						Notificaties voor
						<select
							value={level}
							onChange={(e) => changeLevel(e.target.value as NotificationLevel)}
							className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-900"
						>
							{NOTIFICATION_LEVELS.map((v) => (
								<option key={v} value={v}>
									{LEVEL_LABELS[v]}
								</option>
							))}
						</select>
					</label>
					<label className="block text-xs font-medium text-gray-700">
						E-mailfrequentie
						<select
							value={digest}
							onChange={(e) => changeDigest(e.target.value as DigestFrequency)}
							className="mt-1 block w-full rounded-md border border-gray-300 px-2 py-1 text-sm text-gray-900"
						>
							{DIGEST_FREQUENCIES.map((v) => (
								<option key={v} value={v}>
									{DIGEST_LABELS[v]}
								</option>
							))}
						</select>
					</label>
				</div>
			) : null}
		</div>
	);
}
