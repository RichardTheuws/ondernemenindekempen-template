"use client";

import { useRef, useState, useTransition } from "react";
import { sendMessage } from "./actions";

type Template = {
	id: string;
	name: string;
	subject: string;
	body: string;
};

export function MessageForm({
	entityType,
	entityId,
	templates,
	whatsappLink,
}: {
	entityType: string;
	entityId: number;
	templates: Template[];
	whatsappLink: string | null;
}) {
	const [isPending, startTransition] = useTransition();
	const [subject, setSubject] = useState("");
	const [body, setBody] = useState("");
	const [error, setError] = useState<string | null>(null);
	const formRef = useRef<HTMLFormElement>(null);

	function applyTemplate(templateId: string) {
		const tpl = templates.find((t) => t.id === templateId);
		if (tpl) {
			setSubject(tpl.subject);
			setBody(tpl.body);
		}
	}

	return (
		<form
			ref={formRef}
			action={(formData) => {
				startTransition(async () => {
					setError(null);
					const result = await sendMessage(formData);
					if (result?.error) {
						setError(result.error);
					} else {
						setSubject("");
						setBody("");
					}
				});
			}}
			className="space-y-4 rounded-lg border border-gray-200 bg-white p-6"
		>
			<h3 className="text-base font-semibold text-gray-900">Nieuw bericht</h3>

			{error && (
				<div className="rounded-md border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
					{error}
				</div>
			)}

			<input type="hidden" name="entityType" value={entityType} />
			<input type="hidden" name="entityId" value={entityId} />

			{templates.length > 0 && (
				<div>
					<label htmlFor="template" className="block text-sm font-medium text-gray-700">
						Template
					</label>
					<select
						id="template"
						name="templateId"
						onChange={(e) => applyTemplate(e.target.value)}
						className="mt-1 block w-full rounded-md border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
					>
						<option value="">-- Kies template --</option>
						{templates.map((t) => (
							<option key={t.id} value={t.id}>
								{t.name}
							</option>
						))}
					</select>
				</div>
			)}

			<div>
				<label htmlFor="subject" className="block text-sm font-medium text-gray-700">
					Onderwerp
				</label>
				<input
					id="subject"
					name="subject"
					type="text"
					value={subject}
					onChange={(e) => setSubject(e.target.value)}
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
			</div>

			<div>
				<label htmlFor="body" className="block text-sm font-medium text-gray-700">
					Bericht
				</label>
				<textarea
					id="body"
					name="body"
					rows={5}
					value={body}
					onChange={(e) => setBody(e.target.value)}
					required
					className="mt-1 block w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 focus:border-gray-500 focus:outline-none focus:ring-1 focus:ring-gray-500"
				/>
			</div>

			<div className="flex gap-3">
				<button
					type="submit"
					disabled={isPending}
					className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800 disabled:opacity-50"
				>
					{isPending ? "Versturen..." : "Versturen"}
				</button>
				{whatsappLink && (
					<a
						href={whatsappLink}
						target="_blank"
						rel="noopener noreferrer"
						className="inline-flex items-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
					>
						<svg aria-hidden="true" className="h-4 w-4" viewBox="0 0 24 24" fill="currentColor">
							<path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
						</svg>
						Open WhatsApp
					</a>
				)}
			</div>
		</form>
	);
}
