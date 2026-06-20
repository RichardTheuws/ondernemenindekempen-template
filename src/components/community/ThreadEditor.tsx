"use client";

import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { useCallback, useEffect, useState } from "react";

interface ThreadEditorProps {
	categoryId: number;
	categorySlug: string;
	categoryName: string;
}

const DRAFT_KEY_PREFIX = "oidk:draft:thread:";
const AUTOSAVE_MS = 10_000;

type DraftBlob = {
	title: string;
	body: string;
	updatedAt: number;
};

function draftKey(categoryId: number): string {
	return `${DRAFT_KEY_PREFIX}${categoryId}`;
}

/**
 * Thread-editor: titel + TipTap rich-text body + autosave + AI-draft-hint + submit.
 *
 * Per brief 04 §4.3 + PRD Q4: TipTap met markdown-output. Sprint 4a gebruikt
 * plaintext (tiptap-text-render) voor API; Sprint 5 kan markdown-serializer
 * toevoegen voor echte rich-formatting.
 *
 * Autosave: naar localStorage elke 10s, restore bij heropenen page.
 *
 * **Rules of Hooks**: alle hooks bovenaan, geen early-return tussen hook-calls.
 */
export default function ThreadEditor({
	categoryId,
	categorySlug,
	categoryName,
}: ThreadEditorProps) {
	const [title, setTitle] = useState("");
	const [previewOpen, setPreviewOpen] = useState(false);
	const [submitting, setSubmitting] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [autosavedAt, setAutosavedAt] = useState<number | null>(null);
	const [aiOpen, setAiOpen] = useState(false);
	const [aiBrief, setAiBrief] = useState("");
	const [aiSuggestions, setAiSuggestions] = useState<string[]>([]);
	const [aiBusy, setAiBusy] = useState(false);

	const editor = useEditor({
		extensions: [StarterKit],
		content: "",
		immediatelyRender: false,
		editorProps: {
			attributes: {
				class:
					"prose prose-sm max-w-none min-h-[200px] rounded-md border border-gray-300 bg-white p-3 focus:outline-none focus:ring-1 focus:ring-[#0C7ABF] focus:border-[#0C7ABF]",
				"aria-label": "Bericht-editor",
			},
		},
	});

	// Restore draft on mount.
	useEffect(() => {
		if (!editor) return;
		try {
			const raw = localStorage.getItem(draftKey(categoryId));
			if (!raw) return;
			const draft = JSON.parse(raw) as DraftBlob;
			if (draft?.title) setTitle(draft.title);
			if (draft?.body) editor.commands.setContent(draft.body);
		} catch {
			// ignore malformed draft
		}
	}, [categoryId, editor]);

	// Autosave loop.
	useEffect(() => {
		if (!editor) return;
		const handle = setInterval(() => {
			const body = editor.getHTML();
			try {
				localStorage.setItem(
					draftKey(categoryId),
					JSON.stringify({ title, body, updatedAt: Date.now() }),
				);
				setAutosavedAt(Date.now());
			} catch {
				// ignore quota errors
			}
		}, AUTOSAVE_MS);
		return () => clearInterval(handle);
	}, [categoryId, title, editor]);

	const handleSubmit = useCallback(async () => {
		if (!editor) return;
		const bodyPlain = editor.getText().trim();
		const cleanTitle = title.trim();
		if (cleanTitle.length < 6) {
			setError("Titel moet minstens 6 tekens zijn.");
			return;
		}
		if (bodyPlain.length < 20) {
			setError("Je bericht is nog wat kort (minstens 20 tekens).");
			return;
		}
		setSubmitting(true);
		setError(null);
		try {
			const res = await fetch("/api/community/threads", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					categoryId,
					title: cleanTitle,
					body: bodyPlain,
				}),
			});
			const data = (await res.json()) as
				| { ok: true; threadId: number; slug: string }
				| { ok: false; error?: { message?: string } };
			if (!("ok" in data) || !data.ok) {
				setError(
					(data as { error?: { message?: string } }).error?.message ??
						"Plaatsen mislukt. Probeer opnieuw.",
				);
				return;
			}
			try {
				localStorage.removeItem(draftKey(categoryId));
			} catch {
				// ignore
			}
			window.location.href = `/community/${categorySlug}/${data.slug}`;
		} catch {
			setError("Er ging iets mis. Controleer je verbinding.");
		} finally {
			setSubmitting(false);
		}
	}, [editor, title, categoryId, categorySlug]);

	const handleAiDraft = useCallback(async () => {
		setAiBusy(true);
		try {
			const res = await fetch("/api/community/ai-draft", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify({
					categoryName,
					title: title.trim(),
					brief: aiBrief.trim(),
				}),
			});
			const data = (await res.json()) as { suggestions?: string[] } | { error?: string };
			if ("suggestions" in data && Array.isArray(data.suggestions)) {
				setAiSuggestions(data.suggestions);
			}
		} catch {
			// ignore
		} finally {
			setAiBusy(false);
		}
	}, [title, aiBrief, categoryName]);

	const pickSuggestion = useCallback(
		(text: string) => {
			editor?.commands.setContent(text);
			setAiOpen(false);
		},
		[editor],
	);

	return (
		<div className="space-y-6">
			{/* Title */}
			<div>
				<label htmlFor="thread-title" className="mb-1 block text-sm font-medium text-gray-700">
					Waar gaat je thread over?
				</label>
				<input
					id="thread-title"
					type="text"
					value={title}
					onChange={(e) => setTitle(e.target.value.slice(0, 160))}
					placeholder="Waar wil je over sparren?"
					maxLength={160}
					className="w-full rounded-lg border border-gray-300 px-3 py-2 text-base text-gray-900 placeholder:text-gray-400 focus:border-[#0C7ABF] focus:outline-none focus:ring-1 focus:ring-[#0C7ABF]"
				/>
				<div className="mt-1 flex justify-between text-xs text-gray-500">
					<span>Houd het kort en concreet.</span>
					<span aria-live="polite">{title.length} / 160</span>
				</div>
			</div>

			{/* Body */}
			<div>
				<label className="mb-1 block text-sm font-medium text-gray-700" htmlFor="thread-body">
					Jouw vraag of bericht
				</label>
				{editor ? (
					<>
						<div id="thread-body">
							<EditorToolbar
								onBold={() => editor.chain().focus().toggleBold().run()}
								onItalic={() => editor.chain().focus().toggleItalic().run()}
								onList={() => editor.chain().focus().toggleBulletList().run()}
								onQuote={() => editor.chain().focus().toggleBlockquote().run()}
							/>
							<EditorContent editor={editor} />
						</div>
						<p className="mt-1 text-xs text-gray-500" aria-live="polite">
							{autosavedAt
								? `Concept bewaard om ${new Date(autosavedAt).toLocaleTimeString("nl-NL", {
										hour: "2-digit",
										minute: "2-digit",
									})}`
								: "Autosave staat aan — je werk wordt lokaal bewaard."}
						</p>
					</>
				) : (
					<div className="rounded-md border border-gray-200 bg-gray-50 p-3 text-sm text-gray-500">
						Editor laadt…
					</div>
				)}
			</div>

			{/* AI draft assist */}
			<details
				open={aiOpen}
				onToggle={(e) => setAiOpen((e.target as HTMLDetailsElement).open)}
				className="rounded-lg border border-gray-200 bg-white p-3"
			>
				<summary className="cursor-pointer text-sm font-medium text-gray-700">
					💡 Weet je niet hoe te beginnen?
				</summary>
				<div className="mt-3 space-y-3">
					<label className="block text-xs text-gray-600">
						Wat wil je ongeveer bespreken?
						<textarea
							value={aiBrief}
							onChange={(e) => setAiBrief(e.target.value)}
							rows={2}
							placeholder="Bijvoorbeeld: hoe ga ik om met de nieuwe PFAS-regels in Bladel"
							className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm text-gray-900 placeholder:text-gray-400"
						/>
					</label>
					<button
						type="button"
						onClick={handleAiDraft}
						disabled={aiBusy || !aiBrief.trim()}
						className="rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
					>
						{aiBusy ? "Bezig…" : "Geef me 3 openingsversies"}
					</button>
					{aiSuggestions.length > 0 ? (
						<ul className="space-y-2">
							{aiSuggestions.map((s, i) => (
								<li
									key={`ai-${i}-${s.slice(0, 16)}`}
									className="rounded-md border border-gray-200 p-3"
								>
									<p className="text-sm text-gray-700">{s}</p>
									<button
										type="button"
										onClick={() => pickSuggestion(s)}
										className="mt-2 text-xs font-medium text-[#0C7ABF] underline"
									>
										Gebruik deze versie
									</button>
								</li>
							))}
						</ul>
					) : null}
					<p className="text-xs text-gray-400">
						Max 5 AI-voorstellen per dag. Voorstellen zijn hulp; je blijft zelf verantwoordelijk
						voor wat je plaatst.
					</p>
				</div>
			</details>

			{error ? (
				<div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
					{error}
				</div>
			) : null}

			<div className="flex flex-wrap items-center justify-end gap-3">
				<button
					type="button"
					onClick={() => setPreviewOpen((v) => !v)}
					className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
				>
					{previewOpen ? "Verberg voorbeeld" : "Toon voorbeeld"}
				</button>
				<button
					type="button"
					onClick={handleSubmit}
					disabled={submitting}
					className="rounded-lg bg-[#0C7ABF] px-4 py-2 text-sm font-medium text-white hover:bg-[#0A68A3] disabled:opacity-50"
				>
					{submitting ? "Posten…" : "Plaats thread"}
				</button>
			</div>

			{previewOpen && editor ? (
				<section className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4">
					<h3 className="mb-1 text-xs font-semibold uppercase tracking-wide text-gray-500">
						Voorbeeld
					</h3>
					<h2 className="text-lg font-bold text-gray-900">{title || "(Nog geen titel)"}</h2>
					<div
						className="prose prose-sm mt-2 max-w-none text-gray-800"
						dangerouslySetInnerHTML={{ __html: editor.getHTML() }}
					/>
				</section>
			) : null}
		</div>
	);
}

function EditorToolbar({
	onBold,
	onItalic,
	onList,
	onQuote,
}: {
	onBold: () => void;
	onItalic: () => void;
	onList: () => void;
	onQuote: () => void;
}) {
	const btn =
		"rounded-md border border-gray-200 bg-white px-2.5 py-1 text-sm font-medium text-gray-700 hover:bg-gray-50";
	return (
		<div role="toolbar" aria-label="Opmaak" className="mb-1 flex flex-wrap gap-1">
			<button type="button" onClick={onBold} className={btn} aria-label="Vet">
				<strong>B</strong>
			</button>
			<button type="button" onClick={onItalic} className={btn} aria-label="Cursief">
				<em>I</em>
			</button>
			<button type="button" onClick={onList} className={btn} aria-label="Lijst">
				• Lijst
			</button>
			<button type="button" onClick={onQuote} className={btn} aria-label="Citaat">
				❝ Citaat
			</button>
		</div>
	);
}
