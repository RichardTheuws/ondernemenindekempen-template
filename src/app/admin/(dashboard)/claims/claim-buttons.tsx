"use client";

import { useState, useTransition } from "react";
import { approveClaim, rejectClaim, revokeClaim } from "./actions";

export function ApproveClaimButton({ id }: { id: number }) {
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
						const result = await approveClaim(id);
						if (result.error) setError(result.error);
					})
				}
				className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
			>
				{isPending ? "..." : "Goedkeuren"}
			</button>
		</>
	);
}

export function RejectClaimButton({ id }: { id: number }) {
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
						if (window.confirm("Weet je zeker dat je deze claim wilt afwijzen?")) {
							const result = await rejectClaim(id);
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

export function RevokeClaimButton({ id }: { id: number }) {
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
						if (window.confirm("Weet je zeker dat je deze claim wilt intrekken?")) {
							const result = await revokeClaim(id);
							if (result.error) setError(result.error);
						}
					})
				}
				className="rounded-md border border-red-300 bg-white px-3 py-1.5 text-sm font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
			>
				{isPending ? "..." : "Intrekken"}
			</button>
		</>
	);
}
