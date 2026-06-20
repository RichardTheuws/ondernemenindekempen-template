import { db } from "@/lib/db";
import { messages } from "@/lib/db/schema";
import { getEntityName } from "@/lib/entity-utils";
import { and, asc, eq } from "drizzle-orm";
import Link from "next/link";
import { sendMessage } from "./actions";

export default async function BerichtenThreadPage({
	params,
}: {
	params: Promise<{ entityType: string; entityId: string }>;
}) {
	const { entityType, entityId: entityIdStr } = await params;
	const entityId = Number(entityIdStr);
	const entityName = getEntityName(entityType, entityId);

	const threadMessages = db
		.select()
		.from(messages)
		.where(
			and(
				eq(messages.entityType, entityType as "business" | "association" | "gemeente"),
				eq(messages.entityId, entityId),
			),
		)
		.orderBy(asc(messages.createdAt))
		.all();

	const directionLabels: Record<string, string> = {
		outgoing: "Uitgaand",
		incoming: "Inkomend",
		internal: "Intern",
	};

	return (
		<div className="space-y-6">
			<div className="flex items-center gap-3">
				<Link href="/admin/berichten" className="text-sm text-gray-500 hover:text-gray-700">
					Berichten
				</Link>
				<span className="text-gray-300">/</span>
				<h1 className="text-2xl font-bold text-gray-900">{entityName}</h1>
			</div>

			<div className="space-y-3">
				{threadMessages.map((msg) => (
					<div
						key={msg.id}
						className={`rounded-lg border p-4 ${
							msg.direction === "incoming"
								? "border-gray-300 bg-gray-50"
								: "border-gray-200 bg-white"
						}`}
					>
						<div className="mb-2 flex items-center justify-between text-xs text-gray-500">
							<span>{directionLabels[msg.direction] ?? msg.direction}</span>
							<span>{msg.createdAt ? new Date(msg.createdAt).toLocaleString("nl-NL") : "-"}</span>
						</div>
						{msg.subject && <p className="text-sm font-medium text-gray-900 mb-1">{msg.subject}</p>}
						<p className="text-sm text-gray-700 whitespace-pre-wrap">{msg.body}</p>
					</div>
				))}

				{threadMessages.length === 0 && (
					<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
						<p className="text-gray-500">Geen berichten in dit gesprek.</p>
					</div>
				)}
			</div>

			<div className="rounded-lg border border-gray-200 bg-white p-4">
				<h2 className="text-sm font-semibold text-gray-900 mb-3">Nieuw bericht</h2>
				<form action={sendMessage as unknown as (formData: FormData) => void} className="space-y-3">
					<input type="hidden" name="entityType" value={entityType} />
					<input type="hidden" name="entityId" value={entityId} />
					<div>
						<input
							type="text"
							name="subject"
							placeholder="Onderwerp (optioneel)"
							className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
						/>
					</div>
					<div>
						<textarea
							name="body"
							required
							rows={4}
							placeholder="Schrijf een bericht..."
							className="w-full rounded-lg border border-gray-300 px-3 py-2 text-sm"
						/>
					</div>
					<button
						type="submit"
						className="rounded-lg bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Versturen
					</button>
				</form>
			</div>
		</div>
	);
}
