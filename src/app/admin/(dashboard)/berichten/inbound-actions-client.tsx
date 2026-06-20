"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { archiveMessage, convertToEvent, convertToNews } from "./inbound-actions";

export function InboundMessageActions({ messageId }: { messageId: number }) {
	const router = useRouter();
	const [loading, setLoading] = useState<string | null>(null);

	async function handleAction(action: string) {
		setLoading(action);
		try {
			if (action === "event") {
				await convertToEvent(messageId);
			} else if (action === "news") {
				await convertToNews(messageId);
			} else if (action === "archive") {
				await archiveMessage(messageId);
			}
			router.refresh();
		} catch {
			// Error handling
		} finally {
			setLoading(null);
		}
	}

	return (
		<div className="flex items-center gap-1">
			<button
				type="button"
				onClick={() => handleAction("event")}
				disabled={loading !== null}
				className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
				title="Maak event"
			>
				{loading === "event" ? "..." : "Event"}
			</button>
			<button
				type="button"
				onClick={() => handleAction("news")}
				disabled={loading !== null}
				className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
				title="Maak nieuwsbericht"
			>
				{loading === "news" ? "..." : "Nieuws"}
			</button>
			<button
				type="button"
				onClick={() => handleAction("archive")}
				disabled={loading !== null}
				className="rounded border border-gray-300 px-2 py-0.5 text-xs text-gray-600 hover:bg-gray-50 disabled:opacity-50"
				title="Archiveer"
			>
				{loading === "archive" ? "..." : "Archiveer"}
			</button>
		</div>
	);
}
