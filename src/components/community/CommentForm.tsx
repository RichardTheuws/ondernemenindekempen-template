"use client";

import { useCallback, useState } from "react";

interface CommentFormProps {
	threadId: number;
	parentCommentId?: number;
	onPosted?: () => void;
}

/**
 * Eenvoudig textarea-form voor comments.
 *
 * Server-side body-validatie: min 2 tekens, max 10.000. We doen client-side
 * een simpele leegte-check en tonen API-foutmeldingen rechtstreeks.
 */
export default function CommentForm({ threadId, parentCommentId, onPosted }: CommentFormProps) {
	const [body, setBody] = useState("");
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const handleSubmit = useCallback(
		async (e: React.FormEvent) => {
			e.preventDefault();
			const trimmed = body.trim();
			if (trimmed.length < 2) {
				setError("Typ een reactie (min. 2 tekens).");
				return;
			}
			setSubmitting(true);
			setError(null);
			try {
				const res = await fetch(`/api/community/threads/${threadId}/comments`, {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ body: trimmed, parentCommentId }),
				});
				if (!res.ok) {
					const data = (await res.json().catch(() => null)) as {
						error?: { message?: string };
					} | null;
					setError(data?.error?.message ?? "Reactie plaatsen mislukt.");
					return;
				}
				setBody("");
				onPosted?.();
				// Reload to pick up the new comment from server.
				window.location.reload();
			} catch {
				setError("Er ging iets mis. Controleer je verbinding.");
			} finally {
				setSubmitting(false);
			}
		},
		[body, threadId, parentCommentId, onPosted],
	);

	return (
		<form onSubmit={handleSubmit} className="space-y-2">
			<label htmlFor={`comment-body-${parentCommentId ?? "root"}`} className="sr-only">
				Typ je reactie
			</label>
			<textarea
				id={`comment-body-${parentCommentId ?? "root"}`}
				value={body}
				onChange={(e) => setBody(e.target.value)}
				rows={3}
				maxLength={10000}
				placeholder="Typ je reactie…"
				className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
			/>
			{error ? (
				<div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
					{error}
				</div>
			) : null}
			<div className="flex justify-end">
				<button
					type="submit"
					disabled={submitting || body.trim().length < 2}
					className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
				>
					{submitting ? "Plaatsen…" : "Plaats reactie"}
				</button>
			</div>
		</form>
	);
}
