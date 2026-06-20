"use client";

import {
	REACTION_EMOJI_GLYPHS,
	REACTION_EMOJI_LABELS,
	REACTION_ORDER,
	type ReactionEmoji,
} from "@/lib/community-tokens";
import { useCallback, useState } from "react";

interface ReactionBarProps {
	targetType: "thread" | "comment";
	targetId: number;
	/** Initial count per emoji (server-rendered). */
	initialCounts: Partial<Record<ReactionEmoji, number>>;
	/** Emojis waarmee current user al heeft gereageerd. */
	initialMyReactions: ReactionEmoji[];
	/** Disable alle buttons (bijv. niet ingelogd). */
	readOnly?: boolean;
}

/**
 * Horizontale reactie-emoji-bar.
 *
 * - 6 knoppen, elk met emoji + count
 * - Toggle-state: klik zet aan / weer uit
 * - Optimistic UI: telt direct op/af, roll-back bij error
 * - POST /api/community/reactions met shape { targetType, targetId, emoji }
 *
 * Per brief 04 §5.2: **één reactie per user per target** wordt enforced door
 * de server (toggle). UI toont tooltip met labels bij hover.
 *
 * Per shared.md "Rules of Hooks": alle hooks bovenaan, beslis over render
 * via flag vlak vóór JSX. Geen early-return tussen hook-calls.
 */
export default function ReactionBar({
	targetType,
	targetId,
	initialCounts,
	initialMyReactions,
	readOnly = false,
}: ReactionBarProps) {
	const [counts, setCounts] = useState<Partial<Record<ReactionEmoji, number>>>(initialCounts);
	const [myReactions, setMyReactions] = useState<Set<ReactionEmoji>>(new Set(initialMyReactions));
	const [busy, setBusy] = useState(false);

	const onToggle = useCallback(
		async (emoji: ReactionEmoji) => {
			if (readOnly || busy) return;
			const wasActive = myReactions.has(emoji);
			// Optimistic update
			setBusy(true);
			const prevCounts = { ...counts };
			const nextMy = new Set(myReactions);
			if (wasActive) nextMy.delete(emoji);
			else nextMy.add(emoji);
			setMyReactions(nextMy);
			setCounts((c) => ({
				...c,
				[emoji]: Math.max(0, (c[emoji] ?? 0) + (wasActive ? -1 : 1)),
			}));
			try {
				const res = await fetch("/api/community/reactions", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ targetType, targetId, emoji }),
				});
				if (!res.ok) throw new Error("reactions-toggle failed");
				const data = (await res.json()) as {
					ok: boolean;
					active?: boolean;
					counts?: Partial<Record<ReactionEmoji, number>>;
				};
				if (data?.ok && data.counts) {
					// API-driven reconciliation — overwrites optimistic state with truth.
					setCounts(data.counts);
				}
			} catch {
				// Roll-back optimistic update.
				setCounts(prevCounts);
				setMyReactions(new Set(myReactions));
			} finally {
				setBusy(false);
			}
		},
		[busy, counts, myReactions, readOnly, targetId, targetType],
	);

	return (
		<fieldset className="flex flex-wrap items-center gap-1.5 border-0 p-0 m-0">
			<legend className="sr-only">Reacties</legend>
			{REACTION_ORDER.map((emoji) => {
				const count = counts[emoji] ?? 0;
				const active = myReactions.has(emoji);
				const label = REACTION_EMOJI_LABELS[emoji];
				const glyph = REACTION_EMOJI_GLYPHS[emoji];
				return (
					<button
						key={emoji}
						type="button"
						onClick={() => onToggle(emoji)}
						disabled={readOnly || busy}
						aria-label={`Reageer met ${label}${count > 0 ? `, ${count} reacties` : ""}`}
						aria-pressed={active}
						title={label}
						className={`inline-flex min-h-[32px] items-center gap-1 rounded-full border px-2.5 py-1 text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-60 ${
							active
								? "border-[#0C7ABF] bg-[#0C7ABF]/10 text-[#0C7ABF]"
								: "border-gray-200 bg-white text-gray-700 hover:bg-gray-50"
						}`}
					>
						<span aria-hidden="true" className="text-base leading-none">
							{glyph}
						</span>
						{count > 0 ? <span className="text-xs font-medium tabular-nums">{count}</span> : null}
					</button>
				);
			})}
		</fieldset>
	);
}
