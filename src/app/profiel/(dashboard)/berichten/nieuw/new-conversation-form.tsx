"use client";

import AIDisclosure from "@/components/ai-disclosure";
import { useRouter } from "next/navigation";
import { useState } from "react";

const MAX_SUBJECT_LENGTH = 200;
const MAX_BODY_LENGTH = 5000;

interface NewConversationFormProps {
	recipientId?: number;
	recipientName?: string;
	defaultSubject?: string;
}

export function NewConversationForm({
	recipientId,
	recipientName,
	defaultSubject,
}: NewConversationFormProps) {
	const router = useRouter();
	const [subject, setSubject] = useState(defaultSubject ?? "");
	const [body, setBody] = useState("");
	const [isSubmitting, setIsSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);

	const hasRecipient = recipientId !== undefined;

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		const trimmedSubject = subject.trim();
		const trimmedBody = body.trim();

		if (!trimmedSubject || !trimmedBody || !hasRecipient || isSubmitting) return;

		setIsSubmitting(true);
		setError(null);

		try {
			const res = await fetch("/api/berichten/conversations", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					recipientId,
					subject: trimmedSubject,
					body: trimmedBody,
				}),
			});

			if (!res.ok) {
				const data = await res.json().catch(() => null);
				throw new Error(data?.error ?? "Er ging iets mis bij het aanmaken van het gesprek.");
			}

			const data = await res.json();
			router.push(`/profiel/berichten/${data.conversationId}`);
		} catch (err) {
			setError(err instanceof Error ? err.message : "Er ging iets mis.");
		} finally {
			setIsSubmitting(false);
		}
	}

	return (
		<form onSubmit={handleSubmit} className="space-y-5">
			{/* AI disclosure */}
			<AIDisclosure variant="contact" />

			{/* Recipient */}
			<div>
				<label htmlFor="recipient" className="block text-sm font-medium text-gray-700">
					Ontvanger
				</label>
				{hasRecipient ? (
					<div className="mt-1 flex items-center gap-2 rounded-lg border border-gray-200 bg-gray-50 px-3 py-2">
						<div className="flex h-6 w-6 items-center justify-center rounded-full bg-gray-200 text-xs font-semibold text-gray-600">
							{(recipientName ?? "?").charAt(0).toUpperCase()}
						</div>
						<span className="text-sm text-gray-700">{recipientName}</span>
					</div>
				) : (
					<p className="mt-1 text-sm text-gray-500">
						Gebruik een link vanuit een bedrijfsprofiel om een bericht te sturen, of{" "}
						<a
							href="/profiel/berichten/nieuw?admin=true"
							className="font-medium text-[#0C7ABF] hover:underline"
						>
							neem contact op met OidK
						</a>
						.
					</p>
				)}
			</div>

			{/* Subject */}
			<div>
				<label htmlFor="subject" className="block text-sm font-medium text-gray-700">
					Onderwerp
				</label>
				<input
					id="subject"
					type="text"
					value={subject}
					onChange={(e) => setSubject(e.target.value.slice(0, MAX_SUBJECT_LENGTH))}
					placeholder="Waar gaat het over?"
					className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-[#0C7ABF] focus:ring-1 focus:ring-[#0C7ABF] focus:outline-none"
				/>
				<p className="mt-1 text-right text-xs text-gray-400">
					{subject.length}/{MAX_SUBJECT_LENGTH}
				</p>
			</div>

			{/* Message body */}
			<div>
				<label htmlFor="body" className="block text-sm font-medium text-gray-700">
					Bericht
				</label>
				<textarea
					id="body"
					value={body}
					onChange={(e) => setBody(e.target.value.slice(0, MAX_BODY_LENGTH))}
					placeholder="Typ je bericht..."
					rows={6}
					className="mt-1 w-full resize-none rounded-lg border border-gray-200 px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-[#0C7ABF] focus:ring-1 focus:ring-[#0C7ABF] focus:outline-none"
				/>
				<p className="mt-1 text-right text-xs text-gray-400">
					{body.length}/{MAX_BODY_LENGTH}
				</p>
			</div>

			{/* Error */}
			{error && <div className="rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</div>}

			{/* Submit */}
			<div className="flex justify-end">
				<button
					type="submit"
					disabled={!hasRecipient || !subject.trim() || !body.trim() || isSubmitting}
					className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0A6AA8] disabled:cursor-not-allowed disabled:opacity-50"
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
							Bericht versturen
						</>
					)}
				</button>
			</div>
		</form>
	);
}
