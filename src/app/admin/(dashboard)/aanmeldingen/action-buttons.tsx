"use client";

import { useState, useTransition } from "react";
import { approveBusinessAction, rejectBusinessAction } from "./actions";

export function ApproveButton({ id }: { id: number }) {
	const [isPending, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);

	return (
		<>
			{error && <span className="text-xs text-red-600">{error}</span>}
			<button
				type="button"
				disabled={isPending}
				onClick={() =>
					startTransition(async () => {
						const result = await approveBusinessAction(id);
						if (result.error) setError(result.error);
					})
				}
				className="rounded-md bg-green-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-green-700 disabled:opacity-50"
			>
				{isPending ? "..." : "Goedkeuren"}
			</button>
		</>
	);
}

export function RejectButton({ id }: { id: number }) {
	const [isPending, startTransition] = useTransition();
	const [error, setError] = useState<string | null>(null);

	return (
		<>
			{error && <span className="text-xs text-red-600">{error}</span>}
			<button
				type="button"
				disabled={isPending}
				onClick={() =>
					startTransition(async () => {
						if (window.confirm("Weet je zeker dat je deze aanmelding wilt afwijzen?")) {
							const result = await rejectBusinessAction(id);
							if (result.error) setError(result.error);
						}
					})
				}
				className="rounded-md border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
			>
				{isPending ? "..." : "Afwijzen"}
			</button>
		</>
	);
}
