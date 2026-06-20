"use client";

import {
	MODERATION_ACTIONS,
	MODERATION_ACTION_LABELS,
	type ModerationAction,
} from "@/lib/community/types";
import { useRouter } from "next/navigation";
import { useCallback } from "react";

interface Props {
	actors: string[];
	currentActor: string | null;
	currentAction: ModerationAction | null;
}

/**
 * Client-side filter-formulier voor de publieke moderatie-log.
 *
 * Filter op actor (persona-naam, naam-zoekveld) en action (dropdown uit
 * `MODERATION_ACTIONS`). Submits via router.push naar `?actor=&action=`.
 */
export default function ModerationLogFilters({ actors, currentActor, currentAction }: Props) {
	const router = useRouter();

	const apply = useCallback(
		(next: { actor: string; action: string }) => {
			const qs = new URLSearchParams();
			if (next.actor.trim()) qs.set("actor", next.actor.trim());
			if (next.action.trim()) qs.set("action", next.action.trim());
			const s = qs.toString();
			router.push(s ? `/community/moderatie-log?${s}` : "/community/moderatie-log");
		},
		[router],
	);

	return (
		<form
			onSubmit={(e) => {
				e.preventDefault();
				const form = e.currentTarget;
				const actor = (form.elements.namedItem("actor") as HTMLInputElement | null)?.value ?? "";
				const action = (form.elements.namedItem("action") as HTMLSelectElement | null)?.value ?? "";
				apply({ actor, action });
			}}
			className="flex flex-wrap items-end gap-3 rounded-lg border border-gray-200 bg-white p-3"
		>
			<label className="block text-xs font-medium text-gray-700">
				Moderator
				<input
					name="actor"
					type="text"
					defaultValue={currentActor ?? ""}
					list="modlog-actors"
					placeholder="(alle)"
					className="mt-1 block w-48 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
				/>
				<datalist id="modlog-actors">
					{actors.map((n) => (
						<option key={n} value={n} />
					))}
				</datalist>
			</label>
			<label className="block text-xs font-medium text-gray-700">
				Actie
				<select
					name="action"
					defaultValue={currentAction ?? ""}
					className="mt-1 block w-52 rounded-md border border-gray-300 px-2 py-1.5 text-sm"
				>
					<option value="">Alle acties</option>
					{MODERATION_ACTIONS.map((a) => (
						<option key={a} value={a}>
							{MODERATION_ACTION_LABELS[a]}
						</option>
					))}
				</select>
			</label>
			<button
				type="submit"
				className="rounded-lg bg-[#0C7ABF] px-3 py-1.5 text-sm font-medium text-white hover:bg-[#0A68A3]"
			>
				Filter
			</button>
			{currentActor || currentAction ? (
				<button
					type="button"
					onClick={() => router.push("/community/moderatie-log")}
					className="rounded-lg border border-gray-300 px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					Wis filters
				</button>
			) : null}
		</form>
	);
}
