"use client";

import { useState } from "react";

interface ThreadSummaryProps {
	commentCount: number;
	/** Minimum aantal reacties om samenvatting te tonen (brief-04 §4.19 = 20). */
	minComments?: number;
}

/**
 * Stub-component voor AI-gegenereerde thread-samenvatting.
 *
 * Per brief 04 §4.19: alleen tonen bij 20+ reacties. Echte samenvatting
 * (Claude Haiku) volgt in Sprint 5. Voor nu: placeholder met disclaimer en
 * duidelijke "nog niet beschikbaar"-tekst.
 *
 * Collapsible via native `<details>` — keyboard-accessible zonder extra state
 * management. Reduces-motion-safe.
 */
export default function ThreadSummary({ commentCount, minComments = 20 }: ThreadSummaryProps) {
	const [dismissed, setDismissed] = useState(false);
	if (commentCount < minComments) return null;
	if (dismissed) return null;

	return (
		<details className="my-4 rounded-lg border border-[#FDF8F3] bg-[#FDF8F3] px-4 py-3">
			<summary className="flex cursor-pointer items-center justify-between text-sm font-semibold text-gray-900">
				<span className="inline-flex items-center gap-2">
					<span aria-hidden="true">ℹ️</span>
					Samenvatting
					<span className="font-normal text-gray-500 text-xs">
						· gebaseerd op {commentCount} reacties
					</span>
				</span>
				<button
					type="button"
					onClick={(e) => {
						e.preventDefault();
						setDismissed(true);
					}}
					className="text-xs text-gray-500 hover:text-gray-800"
					aria-label="Sluit samenvatting"
				>
					Verberg
				</button>
			</summary>
			<div className="mt-3 text-sm text-gray-700">
				<p className="italic">
					De automatische samenvatting is nog niet beschikbaar voor deze thread. Zodra er voldoende
					reacties zijn, verschijnt hier een korte TL;DR.
				</p>
				<p className="mt-2 text-xs text-gray-500">
					Automatisch samengevat. Controleer originele reacties voor nuance.
				</p>
			</div>
		</details>
	);
}
