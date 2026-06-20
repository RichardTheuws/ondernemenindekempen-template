"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

const MAX_BODY_LENGTH = 5000;

export function ReplyForm({ conversationId }: { conversationId: number }) {
	const router = useRouter();
	const [body, setBody] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmed = body.trim();
		if (!trimmed || isSubmitting) return;

		setIsSubmitting(true);
		setError(null);

		try {
			const res = await fetch(`/api/berichten/conversations/${conversationId}/messages`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ body: trimmed }),
			});

			if (!res.ok) {
				const data = await res.json().catch(() => null);
				throw new Error(data?.error ?? "Er ging iets mis bij het versturen van je bericht.");
			}

			setBody("");
			router.refresh();
		} catch (err) {
			setError(err instanceof Error ? err.message : "Er ging iets mis.");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<form
			onSubmit={handleSubmit}
			className="rounded-xl border border-gray-200 bg-white p-4 shadow-sm"
		>
			<label htmlFor="reply-body" className="sr-only">
				Bericht
			</label>
			<textarea
				id="reply-body"
				value={body}
				onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY_LENGTH))}
				placeholder="Typ je bericht..."
				rows={3}
				className="w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-[#0C7ABF] focus:ring-1 focus:ring-[#0C7ABF] focus:outline-none"
			/>
			<div className="mt-2 flex items-center justify-between">
				<span className="text-xs text-gray-400">
					{body.length}/{MAX_BODY_LENGTH}
				</span>
				<div className="flex items-center gap-3">
					{error && <p className="text-xs text-red-600">{error}</p>}
					<button
						type="submit"
						disabled={!body.trim() || isSubmitting}
						className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A6AA8] disabled:cursor-not-allowed disabled:opacity-50"
					>
						{isSubmitting ? (
							<>
								<svg
									className="h-4 w-4 animate-spin"
									fill="none"
									viewBox="0 0 24 24"
									aria-hidden="true"
								>
									<circle
										className="opacity-25"
										cx="12"
										cy="12"
										r="10"
										stroke="currentColor"
										strokeWidth="4"
									/>
									<path
										className="opacity-75"
										fill="currentColor"
										d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
									/>
								</svg>
								Versturen...
							</>
						) : (
							<>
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
										d="M6 12 3.269 3.125A59.769 59.769 0 0 1 21.485 12 59.768 59.768 0 0 1 3.27 20.875L5.999 12Zm0 0h7.5"
									/>
								</svg>
								Versturen
							</>
						)}
					</button>
				</div>
			</div>
		</form>
	);
}
