"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteConversation } from "./berichten-actions";

export function DeleteConversationButton({ conversationId }: { conversationId: number }) {
	const router = useRouter();
	const [confirming, setConfirming] = useState(false);
	const [loading, setLoading] = useState(false);

	async function handleDelete(e: React.MouseEvent) {
		e.preventDefault();
		e.stopPropagation();

		if (!confirming) {
			setConfirming(true);
			return;
		}

		setLoading(true);
		try {
			await deleteConversation(conversationId);
			router.refresh();
		} catch {
			// Server action throws on auth/not-found
		} finally {
			setLoading(false);
			setConfirming(false);
		}
	}

	function handleCancel(e: React.MouseEvent) {
		e.preventDefault();
		e.stopPropagation();
		setConfirming(false);
	}

	if (confirming) {
		return (
			<div className="flex shrink-0 items-center gap-1">
				<button
					type="button"
					onClick={handleDelete}
					disabled={loading}
					className="rounded px-2 py-1 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
				>
					{loading ? "..." : "Verwijder"}
				</button>
				<button
					type="button"
					onClick={handleCancel}
					className="rounded px-2 py-1 text-xs text-gray-500 hover:bg-gray-50"
				>
					Annuleer
				</button>
			</div>
		);
	}

	return (
		<button
			type="button"
			onClick={handleDelete}
			aria-label="Gesprek verwijderen"
			className="flex h-11 w-11 shrink-0 items-center justify-center rounded text-gray-500 hover:bg-gray-100 hover:text-red-500"
		>
			<svg
				className="h-4 w-4"
				fill="none"
				viewBox="0 0 24 24"
				strokeWidth={1.5}
				stroke="currentColor"
				aria-hidden="true"
			>
				<path
					strokeLinecap="round"
					strokeLinejoin="round"
					d="m14.74 9-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 0 1-2.244 2.077H8.084a2.25 2.25 0 0 1-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 0 0-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 0 1 3.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 0 0-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 0 0-7.5 0"
				/>
			</svg>
		</button>
	);
}
