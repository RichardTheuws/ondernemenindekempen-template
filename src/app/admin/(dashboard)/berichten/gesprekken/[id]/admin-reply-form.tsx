"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

export function AdminReplyForm({ conversationId }: { conversationId: number }) {
	const router = useRouter();
	const [body, setBody] = useState("");
	const [sending, setSending] = useState(false);
	const [error, setError] = useState<string | null>(null);

	async function handleSubmit(e: React.FormEvent) {
		e.preventDefault();
		if (!body.trim()) return;

		setSending(true);
		setError(null);

		try {
			const res = await fetch(`/api/admin/berichten/conversations/${conversationId}/messages`, {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({ body: body.trim() }),
			});

			if (!res.ok) {
				const data = await res.json();
				setError(data.error ?? "Verzenden mislukt");
				return;
			}

			setBody("");
			router.refresh();
		} catch {
			setError("Verzenden mislukt");
		} finally {
			setSending(false);
		}
	}

	return (
		<form onSubmit={handleSubmit} className="border-t border-gray-200 bg-white p-4">
			{error && <p className="mb-2 text-sm text-red-600">{error}</p>}
			<div className="flex gap-3">
				<textarea
					value={body}
					onChange={(e) => setBody(e.target.value)}
					placeholder="Typ een antwoord..."
					rows={2}
					maxLength={5000}
					className="flex-1 resize-none rounded-lg border border-gray-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none focus:ring-1 focus:ring-blue-500"
				/>
				<button
					type="submit"
					disabled={sending || !body.trim()}
					className="shrink-0 self-end rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A6AA8] disabled:opacity-50"
				>
					{sending ? "..." : "Verstuur"}
				</button>
			</div>
		</form>
	);
}
