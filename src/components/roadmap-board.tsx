"use client";

import {
	COMPLEXITY_LABELS,
	COMPLEXITY_STYLES,
	PILLARS,
	PILLAR_LABELS,
	type Pillar,
	ROADMAP_STATUSES,
	type RoadmapItem,
	type RoadmapStatus,
	type RoadmapVoteResponse,
	STATUS_LABELS,
	STATUS_STYLES,
	filterRoadmapItems,
	sortRoadmapItems,
} from "@/lib/roadmap/types";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";

interface RoadmapBoardProps {
	initialItems: RoadmapItem[];
	initialTotalVotes: number;
}

const DEFAULT_STATUSES: RoadmapStatus[] = ["idea", "planned", "in_progress"];

export default function RoadmapBoard({ initialItems, initialTotalVotes }: RoadmapBoardProps) {
	const [items, setItems] = useState<RoadmapItem[]>(initialItems);
	const [totalVotes, setTotalVotes] = useState<number>(initialTotalVotes);
	const [pillar, setPillar] = useState<Pillar | "">("");
	const [statuses, setStatuses] = useState<Set<RoadmapStatus>>(new Set(DEFAULT_STATUSES));
	const [votedIds, setVotedIds] = useState<Set<number>>(new Set());
	const [toast, setToast] = useState<string | null>(null);

	// Restore voted ids from localStorage so the UI reflects prior votes.
	useEffect(() => {
		if (typeof window === "undefined") return;
		try {
			const raw = window.localStorage.getItem("oidk_roadmap_voted");
			if (raw) {
				const parsed = JSON.parse(raw);
				if (Array.isArray(parsed)) {
					setVotedIds(new Set(parsed.filter((x): x is number => typeof x === "number")));
				}
			}
		} catch {
			// Ignore malformed local state.
		}
	}, []);

	const persistVoted = useCallback((ids: Set<number>) => {
		if (typeof window === "undefined") return;
		try {
			window.localStorage.setItem("oidk_roadmap_voted", JSON.stringify([...ids]));
		} catch {
			// Storage can be full or disabled — we've already updated UI.
		}
	}, []);

	// Auto-clear toast.
	useEffect(() => {
		if (!toast) return;
		const id = window.setTimeout(() => setToast(null), 2500);
		return () => window.clearTimeout(id);
	}, [toast]);

	const filteredSorted = useMemo(
		() => sortRoadmapItems(filterRoadmapItems(items, pillar, statuses)),
		[items, pillar, statuses],
	);

	const toggleStatus = useCallback((status: RoadmapStatus) => {
		setStatuses((prev) => {
			const next = new Set(prev);
			if (next.has(status)) {
				next.delete(status);
			} else {
				next.add(status);
			}
			// Empty set means "all" — that is valid and intentional.
			return next;
		});
	}, []);

	const vote = useCallback(
		async (itemId: number) => {
			if (votedIds.has(itemId)) return;

			// Optimistic UI.
			setVotedIds((prev) => {
				const next = new Set(prev);
				next.add(itemId);
				persistVoted(next);
				return next;
			});
			setItems((prev) =>
				prev.map((it) => (it.id === itemId ? { ...it, voteCount: it.voteCount + 1 } : it)),
			);
			setTotalVotes((v) => v + 1);

			try {
				const res = await fetch("/api/roadmap/vote", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ itemId }),
				});
				if (!res.ok) throw new Error("vote failed");
				const data = (await res.json()) as RoadmapVoteResponse;
				// Reconcile with authoritative count (in case of dedupe).
				setItems((prev) =>
					prev.map((it) => (it.id === itemId ? { ...it, voteCount: data.voteCount } : it)),
				);
				if (data.counted) {
					setToast("Bedankt voor je stem");
				} else {
					setToast("Je had deze al gestemd — telt maar één keer");
				}
			} catch {
				// Rollback optimistic update.
				setVotedIds((prev) => {
					const next = new Set(prev);
					next.delete(itemId);
					persistVoted(next);
					return next;
				});
				setItems((prev) =>
					prev.map((it) =>
						it.id === itemId ? { ...it, voteCount: Math.max(0, it.voteCount - 1) } : it,
					),
				);
				setTotalVotes((v) => Math.max(0, v - 1));
				setToast("Stem niet opgeslagen — probeer het opnieuw");
			}
		},
		[votedIds, persistVoted],
	);

	return (
		<div>
			{/* Sticky survey-CTA */}
			<div className="-mx-4 sticky top-0 z-20 mb-6 border-gray-200 border-b bg-[#FDF8F3]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
				<div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3">
					<p className="text-gray-800 text-sm">
						Liever eerst 9 korte vragen beantwoorden in plaats van stemmen?
					</p>
					<Link
						href="/survey/richting"
						className="inline-flex items-center gap-1 rounded-full bg-[#0C7ABF] px-4 py-1.5 font-medium text-sm text-white hover:bg-[#0a6aa3] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2"
					>
						Vul de korte vragenlijst in <span aria-hidden="true">→</span>
					</Link>
				</div>
			</div>

			<div className="flex flex-wrap items-baseline justify-between gap-2 text-gray-600 text-sm">
				<p>
					{items.length} ideeën &amp; features in beeld — <strong>{totalVotes}</strong> stemmen tot
					nu toe.
				</p>
				<p className="text-gray-500 text-xs">Anoniem stemmen, één klik, geen account nodig.</p>
			</div>

			{/* Pillar filter */}
			<div className="mt-6 flex flex-wrap gap-2">
				<button
					type="button"
					onClick={() => setPillar("")}
					className={`rounded-full border px-3 py-1 font-medium text-xs transition-all ${
						pillar === ""
							? "border-gray-900 bg-gray-900 text-white"
							: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
					}`}
				>
					Alle
				</button>
				{PILLARS.map((p) => (
					<button
						key={p}
						type="button"
						onClick={() => setPillar(p)}
						className={`rounded-full border px-3 py-1 font-medium text-xs transition-all ${
							pillar === p
								? "border-gray-900 bg-gray-900 text-white"
								: "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
						}`}
					>
						{PILLAR_LABELS[p]}
					</button>
				))}
			</div>

			{/* Status filter */}
			<div className="mt-3 flex flex-wrap items-center gap-2">
				<span className="text-gray-500 text-xs">Status:</span>
				{ROADMAP_STATUSES.map((s) => {
					const active = statuses.has(s);
					return (
						<button
							key={s}
							type="button"
							onClick={() => toggleStatus(s)}
							aria-pressed={active}
							className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 font-medium text-xs transition-all ${
								active ? STATUS_STYLES[s] : "border-gray-200 bg-white text-gray-500"
							}`}
						>
							{STATUS_LABELS[s]}
						</button>
					);
				})}
			</div>

			{/* Items grid */}
			<ul className="mt-8 grid grid-cols-1 gap-4 md:grid-cols-2">
				{filteredSorted.map((item) => {
					const voted = votedIds.has(item.id);
					return (
						<li
							key={item.id}
							className="flex flex-col rounded-lg border border-gray-200 bg-[#FDF8F3] p-5 shadow-sm"
						>
							<div className="flex flex-wrap items-center gap-2">
								<span
									className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium text-xs ${STATUS_STYLES[item.status]}`}
								>
									{STATUS_LABELS[item.status]}
								</span>
								<span
									className={`inline-flex items-center rounded-full border px-2 py-0.5 font-medium text-xs ${COMPLEXITY_STYLES[item.complexity]}`}
									title={`Geschatte omvang: ${COMPLEXITY_LABELS[item.complexity]}`}
								>
									{item.complexity}
								</span>
								<span className="inline-flex items-center rounded-full border border-gray-200 bg-white px-2 py-0.5 text-gray-600 text-xs">
									{PILLAR_LABELS[item.pillar]}
								</span>
							</div>
							<h3 className="mt-3 font-semibold text-[#1A202C] text-base">{item.title}</h3>
							<p className="mt-1 flex-1 text-gray-700 text-sm">{item.description}</p>
							<div className="mt-4 flex items-center justify-between">
								<button
									type="button"
									onClick={() => vote(item.id)}
									disabled={voted || item.status === "live"}
									aria-pressed={voted}
									className={`inline-flex items-center gap-2 rounded-full px-4 py-1.5 font-medium text-sm transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0C7ABF] focus-visible:ring-offset-2 ${
										item.status === "live"
											? "cursor-not-allowed bg-gray-100 text-gray-400"
											: voted
												? "bg-emerald-50 text-emerald-800"
												: "bg-[#0C7ABF] text-white hover:bg-[#0a6aa3]"
									}`}
								>
									<svg
										aria-hidden="true"
										className="h-4 w-4"
										viewBox="0 0 24 24"
										fill="none"
										stroke="currentColor"
										strokeWidth={2}
										strokeLinecap="round"
										strokeLinejoin="round"
									>
										<path d="M7 10l5-5 5 5" />
										<path d="M12 19V5" />
									</svg>
									{item.status === "live" ? "Al live" : voted ? "Gestemd" : "Stem"}
								</button>
								<span className="font-medium text-gray-700 text-sm">
									{item.voteCount} <span className="text-gray-500 text-xs">stem(men)</span>
								</span>
							</div>
						</li>
					);
				})}
			</ul>

			{filteredSorted.length === 0 ? (
				<p className="mt-8 rounded-lg border border-gray-200 border-dashed bg-white p-8 text-center text-gray-600 text-sm">
					Geen items voor deze filter. Probeer een andere pijler of status.
				</p>
			) : null}

			{toast ? (
				<output
					aria-live="polite"
					className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-full bg-gray-900 px-4 py-2 font-medium text-sm text-white shadow-lg"
				>
					{toast}
				</output>
			) : null}
		</div>
	);
}
