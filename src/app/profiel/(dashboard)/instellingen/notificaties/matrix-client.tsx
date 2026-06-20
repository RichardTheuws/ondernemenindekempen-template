"use client";

import type {
	DigestFrequency,
	NotificationChannel,
	NotificationEventType,
	NotificationPreferenceMatrix,
} from "@/lib/community/types";
import {
	DIGEST_FREQUENCIES,
	NOTIFICATION_CHANNELS,
	NOTIFICATION_EVENT_LABELS,
	NOTIFICATION_EVENT_TYPES,
} from "@/lib/community/types";
import { useCallback, useEffect, useRef, useState } from "react";

const CHANNEL_LABELS: Record<NotificationChannel, string> = {
	in_app: "In de app",
	email: "E-mail",
	telegram: "Telegram",
};

const DIGEST_LABELS: Record<DigestFrequency, string> = {
	immediate: "Direct",
	daily: "Dagelijks (09:00)",
	weekly: "Wekelijks (maandag 09:00)",
	never: "Nooit",
};

// Events die we NIET in de matrix tonen (pseudo-digest-rijen).
const HIDDEN_EVENTS: NotificationEventType[] = ["digest_daily", "digest_weekly"];

/**
 * Notification-preferences matrix: event × channel toggles + globale digest.
 *
 * Debounced: save bij wijziging na 500ms stilte. Toast bij succes.
 * Fail-silent: bij netwerkfout blijven wijzigingen lokaal zichtbaar (optimistic).
 */
export default function NotificationMatrix() {
	const [matrix, setMatrix] = useState<NotificationPreferenceMatrix | null>(null);
	const [saving, setSaving] = useState(false);
	const [savedAt, setSavedAt] = useState<number | null>(null);
	const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
	const pending = useRef<
		Array<{ channel: NotificationChannel; eventType: NotificationEventType; enabled: boolean }>
	>([]);
	const pendingDigest = useRef<DigestFrequency | null>(null);

	useEffect(() => {
		let mounted = true;
		(async () => {
			try {
				const res = await fetch("/api/community/notification-preferences");
				if (!res.ok) return;
				const data = (await res.json()) as { preferences: NotificationPreferenceMatrix };
				if (mounted) setMatrix(data.preferences);
			} catch {
				// ignore
			}
		})();
		return () => {
			mounted = false;
		};
	}, []);

	const scheduleSave = useCallback(() => {
		if (saveTimer.current) clearTimeout(saveTimer.current);
		saveTimer.current = setTimeout(async () => {
			if (pending.current.length === 0 && !pendingDigest.current) return;
			setSaving(true);
			try {
				const body: {
					updates: Array<{
						channel: NotificationChannel;
						eventType: NotificationEventType;
						enabled: boolean;
					}>;
					digestFrequency?: DigestFrequency;
				} = { updates: [...pending.current] };
				if (pendingDigest.current) body.digestFrequency = pendingDigest.current;
				const res = await fetch("/api/community/notification-preferences", {
					method: "PATCH",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify(body),
				});
				if (res.ok) {
					const data = (await res.json()) as { preferences: NotificationPreferenceMatrix };
					setMatrix(data.preferences);
					setSavedAt(Date.now());
					pending.current = [];
					pendingDigest.current = null;
				}
			} finally {
				setSaving(false);
			}
		}, 500);
	}, []);

	const toggle = useCallback(
		(event: NotificationEventType, channel: NotificationChannel) => {
			if (!matrix) return;
			const nextEnabled = !matrix.preferences[event][channel];
			const nextMatrix: NotificationPreferenceMatrix = {
				...matrix,
				preferences: {
					...matrix.preferences,
					[event]: {
						...matrix.preferences[event],
						[channel]: nextEnabled,
					},
				},
			};
			setMatrix(nextMatrix);
			pending.current.push({ channel, eventType: event, enabled: nextEnabled });
			scheduleSave();
		},
		[matrix, scheduleSave],
	);

	const setDigest = useCallback(
		(freq: DigestFrequency) => {
			if (!matrix) return;
			setMatrix({ ...matrix, digestFrequency: freq });
			pendingDigest.current = freq;
			scheduleSave();
		},
		[matrix, scheduleSave],
	);

	if (!matrix) {
		return <div className="text-sm text-gray-500">Voorkeuren laden…</div>;
	}

	const visibleEvents = NOTIFICATION_EVENT_TYPES.filter((e) => !HIDDEN_EVENTS.includes(e));

	return (
		<div className="space-y-6">
			<div className="overflow-x-auto rounded-lg border border-gray-200 bg-white">
				<table className="min-w-full divide-y divide-gray-200 text-sm">
					<thead className="bg-gray-50">
						<tr>
							<th className="px-4 py-2 text-left text-xs font-medium uppercase text-gray-500">
								Event
							</th>
							{NOTIFICATION_CHANNELS.map((ch) => (
								<th
									key={ch}
									className="px-4 py-2 text-center text-xs font-medium uppercase text-gray-500"
								>
									{CHANNEL_LABELS[ch]}
									{ch === "telegram" && !matrix.telegramLinked ? (
										<span className="ml-1 text-[10px] font-normal normal-case text-gray-400">
											(niet gekoppeld)
										</span>
									) : null}
								</th>
							))}
						</tr>
					</thead>
					<tbody className="divide-y divide-gray-100">
						{visibleEvents.map((event) => (
							<tr key={event}>
								<td className="px-4 py-3 text-gray-700">{NOTIFICATION_EVENT_LABELS[event]}</td>
								{NOTIFICATION_CHANNELS.map((ch) => {
									const checked = matrix.preferences[event][ch];
									const disabled = ch === "telegram" && !matrix.telegramLinked;
									return (
										<td key={ch} className="px-4 py-3 text-center">
											<label className="inline-flex cursor-pointer items-center">
												<input
													type="checkbox"
													checked={checked}
													onChange={() => toggle(event, ch)}
													disabled={disabled}
													aria-label={`${NOTIFICATION_EVENT_LABELS[event]} via ${CHANNEL_LABELS[ch]}`}
													className="h-4 w-4 rounded border-gray-300 text-[#0C7ABF] focus:ring-[#0C7ABF] disabled:opacity-40"
												/>
											</label>
										</td>
									);
								})}
							</tr>
						))}
					</tbody>
				</table>
			</div>

			<fieldset className="rounded-lg border border-gray-200 bg-white p-4">
				<legend className="px-2 text-sm font-medium text-gray-700">Digest-frequentie</legend>
				<div className="space-y-2">
					{DIGEST_FREQUENCIES.map((freq) => (
						<label key={freq} className="flex items-center gap-3">
							<input
								type="radio"
								name="digest-freq"
								value={freq}
								checked={matrix.digestFrequency === freq}
								onChange={() => setDigest(freq)}
								className="h-4 w-4 border-gray-300 text-[#0C7ABF] focus:ring-[#0C7ABF]"
							/>
							<span className="text-sm text-gray-700">{DIGEST_LABELS[freq]}</span>
						</label>
					))}
				</div>
			</fieldset>

			<p className="text-xs text-gray-500" aria-live="polite">
				{saving
					? "Opslaan…"
					: savedAt
						? `Opgeslagen om ${new Date(savedAt).toLocaleTimeString("nl-NL", {
								hour: "2-digit",
								minute: "2-digit",
							})}`
						: "Wijzigingen worden automatisch opgeslagen."}
			</p>
		</div>
	);
}
