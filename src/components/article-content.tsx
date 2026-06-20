import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";

/** Parse inline markdown (links + bold) into React nodes */
function renderInlineMarkdown(text: string): ReactNode[] {
	const regex = /\[([^\]]+)\]\(([^)]+)\)|\*\*([^*]+)\*\*/g;
	const matches = Array.from(text.matchAll(regex));
	if (matches.length === 0) return [text];

	const parts: ReactNode[] = [];
	let lastIndex = 0;

	for (const m of matches) {
		const idx = m.index ?? 0;
		if (idx > lastIndex) {
			parts.push(text.slice(lastIndex, idx));
		}

		if (m[1] && m[2]) {
			const href = m[2];
			if (href.startsWith("http")) {
				parts.push(
					<a
						key={`${idx}-link`}
						href={href}
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
						target="_blank"
						rel="noopener noreferrer"
					>
						{m[1]}
					</a>,
				);
			} else {
				parts.push(
					<Link
						key={`${idx}-link`}
						href={href}
						className="text-[#0C7ABF] underline underline-offset-2 hover:text-[#0a6aa3]"
					>
						{m[1]}
					</Link>,
				);
			}
		} else if (m[3]) {
			parts.push(<strong key={`${idx}-bold`}>{m[3]}</strong>);
		}

		lastIndex = idx + m[0].length;
	}

	if (lastIndex < text.length) {
		parts.push(text.slice(lastIndex));
	}

	return parts;
}

type CalloutVariant = "info" | "warning" | "tip" | "note" | "success";

type Block =
	| { kind: "heading"; level: 2 | 3; text: string }
	| { kind: "paragraph"; text: string }
	| { kind: "ul"; items: string[] }
	| { kind: "ol"; items: string[] }
	| { kind: "table"; lines: string[] }
	| { kind: "image"; alt: string; src: string; caption?: string }
	| { kind: "callout"; variant: CalloutVariant; title?: string; body: string }
	| {
			kind: "tool";
			name: string;
			logo?: string;
			link?: string;
			tagline?: string;
			body: string;
	  }
	| { kind: "toolgrid"; tools: ToolSpec[] };

interface ToolSpec {
	name: string;
	logo?: string;
	link?: string;
	tagline?: string;
	body: string;
}

const CALLOUT_VARIANTS = new Set<CalloutVariant>(["info", "warning", "tip", "note", "success"]);

function isImageLine(line: string): RegExpMatchArray | null {
	return line.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"([^"]+)")?\)\s*$/);
}

/**
 * Merge paragraphs that belong inside a ::: fenced block.
 * Content is split on blank lines; fenced blocks may span multiple paragraphs.
 */
function mergeFencedParagraphs(paragraphs: string[]): string[] {
	const result: string[] = [];
	let i = 0;
	while (i < paragraphs.length) {
		const p = paragraphs[i];
		// Detect opening fence (line starts with ::: followed by a keyword, not a bare ::: close)
		const firstLine = p.split("\n")[0];
		const opensFence = /^:::[a-z]+/.test(firstLine);
		// Check whether this paragraph already contains a closing ::: on its own line
		const lines = p.split("\n");
		const hasClose = lines.slice(1).some((l) => l.trim() === ":::");

		if (opensFence && !hasClose) {
			// Collect subsequent paragraphs until we hit one that ends with :::
			const pieces = [p];
			let j = i + 1;
			while (j < paragraphs.length) {
				pieces.push(paragraphs[j]);
				const innerLines = paragraphs[j].split("\n");
				if (innerLines.some((l) => l.trim() === ":::")) {
					break;
				}
				j++;
			}
			result.push(pieces.join("\n\n"));
			i = j + 1;
		} else {
			result.push(p);
			i++;
		}
	}
	return result;
}

function parseToolBlock(inner: string): ToolSpec {
	const lines = inner.split("\n");
	const meta: Record<string, string> = {};
	const bodyLines: string[] = [];
	let inBody = false;

	for (const l of lines) {
		if (!inBody) {
			const kv = l.match(/^(name|logo|link|tagline):\s*(.+)$/);
			if (kv) {
				meta[kv[1]] = kv[2].trim();
				continue;
			}
			if (l.trim() === "") {
				inBody = true;
				continue;
			}
		}
		bodyLines.push(l);
	}

	return {
		name: meta.name ?? "",
		logo: meta.logo,
		link: meta.link,
		tagline: meta.tagline,
		body: bodyLines.join("\n").trim(),
	};
}

function parseBlocks(content: string): Block[] {
	const rawParagraphs = content.split("\n\n");
	const paragraphs = mergeFencedParagraphs(rawParagraphs);
	const blocks: Block[] = [];

	for (const paragraph of paragraphs) {
		const trimmed = paragraph.trim();
		if (trimmed === "") continue;

		// Fenced blocks :::<variant> [title]
		const fenceMatch = trimmed.match(/^:::([a-z]+)(?:\s+(.+?))?\n([\s\S]*?)\n:::\s*$/);
		if (fenceMatch) {
			const variant = fenceMatch[1];
			const title = fenceMatch[2]?.trim();
			const inner = fenceMatch[3];

			if (variant === "tool") {
				blocks.push({ kind: "tool", ...parseToolBlock(inner) });
				continue;
			}
			if (variant === "tools" || variant === "toolgrid") {
				// Multiple ::tool sub-blocks separated by ---
				const toolChunks = inner
					.split(/\n---+\n/g)
					.map((c) => c.trim())
					.filter(Boolean);
				blocks.push({
					kind: "toolgrid",
					tools: toolChunks.map(parseToolBlock),
				});
				continue;
			}
			if (CALLOUT_VARIANTS.has(variant as CalloutVariant)) {
				blocks.push({
					kind: "callout",
					variant: variant as CalloutVariant,
					title,
					body: inner.trim(),
				});
				continue;
			}
			// Unknown fence — fall through as paragraph
		}

		// Headings
		if (trimmed.startsWith("## ")) {
			blocks.push({ kind: "heading", level: 2, text: trimmed.slice(3) });
			continue;
		}
		if (trimmed.startsWith("### ")) {
			blocks.push({ kind: "heading", level: 3, text: trimmed.slice(4) });
			continue;
		}

		// Standalone image (may span one line or be wrapped)
		const imgMatch = isImageLine(trimmed);
		if (imgMatch) {
			blocks.push({
				kind: "image",
				alt: imgMatch[1],
				src: imgMatch[2],
				caption: imgMatch[3],
			});
			continue;
		}

		// Tables
		if (trimmed.includes("|") && trimmed.includes("\n")) {
			const lines = trimmed.split("\n").filter((l) => l.trim().startsWith("|"));
			if (lines.length >= 2) {
				blocks.push({ kind: "table", lines });
				continue;
			}
		}

		// Lists
		if (trimmed.startsWith("- ")) {
			blocks.push({
				kind: "ul",
				items: trimmed
					.split("\n")
					.filter((l) => l.startsWith("- "))
					.map((l) => l.slice(2)),
			});
			continue;
		}
		if (/^\d+\.\s/.test(trimmed)) {
			blocks.push({
				kind: "ol",
				items: trimmed
					.split("\n")
					.filter((l) => /^\d+\.\s/.test(l))
					.map((l) => l.replace(/^\d+\.\s/, "")),
			});
			continue;
		}

		blocks.push({ kind: "paragraph", text: trimmed });
	}

	return blocks;
}

// ---------------------------------------------------------------------------
// Block renderers
// ---------------------------------------------------------------------------

const CALLOUT_STYLES: Record<
	CalloutVariant,
	{ border: string; bg: string; icon: string; iconColor: string; label: string }
> = {
	info: {
		border: "border-[#0C7ABF]",
		bg: "bg-[#EFF6FB]",
		icon: "M12 9v3.75m9-.75a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9 3.75h.008v.008H12v-.008Z",
		iconColor: "text-[#0C7ABF]",
		label: "Info",
	},
	warning: {
		border: "border-amber-500",
		bg: "bg-amber-50",
		icon: "M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126ZM12 15.75h.008v.008H12v-.008Z",
		iconColor: "text-amber-600",
		label: "Let op",
	},
	tip: {
		border: "border-emerald-500",
		bg: "bg-emerald-50",
		icon: "M12 18v-5.25m0 0a6.01 6.01 0 0 0 1.5-.189m-1.5.189a6.01 6.01 0 0 1-1.5-.189m3.75 7.478a12.06 12.06 0 0 1-4.5 0m3.75 2.383a14.406 14.406 0 0 1-3 0M14.25 18v-.192c0-.983.658-1.823 1.508-2.316a7.5 7.5 0 1 0-7.517 0c.85.493 1.509 1.333 1.509 2.316V18",
		iconColor: "text-emerald-600",
		label: "Tip",
	},
	note: {
		border: "border-gray-400",
		bg: "bg-gray-50",
		icon: "M11.25 11.25l.041-.02a.75.75 0 0 1 1.063.852l-.708 2.836a.75.75 0 0 0 1.063.853l.041-.021M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Zm-9-3.75h.008v.008H12V8.25Z",
		iconColor: "text-gray-600",
		label: "Opmerking",
	},
	success: {
		border: "border-green-600",
		bg: "bg-green-50",
		icon: "M9 12.75 11.25 15 15 9.75M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z",
		iconColor: "text-green-700",
		label: "Klaar",
	},
};

function renderParagraphs(body: string, className?: string): ReactNode {
	const paras = body.split("\n\n").filter((p) => p.trim() !== "");
	return paras.map((p, i) => (
		<p
			key={`${p.slice(0, 40)}-${i}`}
			className={i === 0 ? className : `${className ?? ""} mt-2`.trim()}
		>
			{renderInlineMarkdown(p)}
		</p>
	));
}

function Callout({
	variant,
	title,
	body,
}: {
	variant: CalloutVariant;
	title?: string;
	body: string;
}) {
	const s = CALLOUT_STYLES[variant];
	return (
		<aside
			className={`my-6 rounded-r-md border-l-4 ${s.border} ${s.bg} p-4 sm:p-5`}
			aria-label={title ?? s.label}
		>
			<div className="flex items-start gap-3">
				<svg
					aria-hidden="true"
					className={`h-5 w-5 shrink-0 ${s.iconColor} mt-0.5`}
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.75}
					stroke="currentColor"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d={s.icon} />
				</svg>
				<div className="min-w-0 flex-1">
					{title && <p className="text-sm font-semibold text-gray-900">{title}</p>}
					<div className={`text-sm text-gray-700 ${title ? "mt-1" : ""}`}>
						{renderParagraphs(body)}
					</div>
				</div>
			</div>
		</aside>
	);
}

function ToolCard({ tool }: { tool: ToolSpec }) {
	const linkProps = tool.link
		? ({
				href: tool.link,
				target: "_blank",
				rel: "noopener noreferrer",
			} as const)
		: null;

	return (
		<div className="my-6 rounded-lg border border-gray-200 bg-white p-5 shadow-sm">
			<div className="flex flex-col gap-4 sm:flex-row sm:items-start">
				{tool.logo && (
					<div className="relative flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-md bg-[#FDF8F3] p-2 sm:h-16 sm:w-16">
						<Image
							src={tool.logo}
							alt={`${tool.name} logo`}
							width={64}
							height={64}
							className="h-full w-full object-contain"
						/>
					</div>
				)}
				<div className="min-w-0 flex-1">
					<div className="flex flex-wrap items-baseline gap-x-3">
						<h4 className="text-base font-semibold text-gray-900">{tool.name}</h4>
						{tool.tagline && <span className="text-sm italic text-gray-500">{tool.tagline}</span>}
					</div>
					{tool.body && (
						<div className="mt-2 text-sm text-gray-700">{renderParagraphs(tool.body)}</div>
					)}
					{linkProps && (
						<a
							{...linkProps}
							className="mt-3 inline-flex items-center gap-1 text-sm font-medium text-[#0C7ABF] hover:text-[#0a6aa3]"
						>
							Bezoek {tool.name}
							<svg
								aria-hidden="true"
								className="h-3.5 w-3.5"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M13.5 6H5.25A2.25 2.25 0 0 0 3 8.25v10.5A2.25 2.25 0 0 0 5.25 21h10.5A2.25 2.25 0 0 0 18 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
								/>
							</svg>
						</a>
					)}
				</div>
			</div>
		</div>
	);
}

function ArticleImage({
	alt,
	src,
	caption,
}: {
	alt: string;
	src: string;
	caption?: string;
}) {
	return (
		<figure className="my-8">
			<div className="overflow-hidden rounded-lg border border-gray-200">
				<Image
					src={src}
					alt={alt}
					width={1200}
					height={675}
					className="h-auto w-full"
					sizes="(max-width: 1024px) 100vw, 800px"
				/>
			</div>
			{caption && (
				<figcaption className="mt-2 text-center text-xs italic text-gray-500">
					{renderInlineMarkdown(caption)}
				</figcaption>
			)}
		</figure>
	);
}

function MarkdownTable({ lines }: { lines: string[] }) {
	const parseRow = (line: string) =>
		line
			.split("|")
			.slice(1, -1)
			.map((cell) => cell.trim());
	const headerCells = parseRow(lines[0]);
	const separator = lines.findIndex((l) => /^\|[\s-:|]+\|$/.test(l.trim()));
	const bodyLines = separator >= 0 ? lines.slice(separator + 1) : lines.slice(1);

	return (
		<div className="mt-4 -mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
			<table className="min-w-full divide-y divide-gray-200 rounded-lg border border-gray-200 text-sm">
				<thead className="bg-gray-50">
					<tr>
						{headerCells.map((cell) => (
							<th
								key={cell}
								className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-gray-500"
							>
								{renderInlineMarkdown(cell)}
							</th>
						))}
					</tr>
				</thead>
				<tbody className="divide-y divide-gray-100">
					{bodyLines.map((line, rowIdx) => (
						<tr
							key={`${line.slice(0, 40)}-${rowIdx}`}
							className={rowIdx % 2 === 0 ? "bg-white" : "bg-gray-50/50"}
						>
							{parseRow(line).map((cell, cellIdx) => (
								<td key={`${cell.slice(0, 40)}-${cellIdx}`} className="px-4 py-2.5 text-gray-700">
									{renderInlineMarkdown(cell)}
								</td>
							))}
						</tr>
					))}
				</tbody>
			</table>
		</div>
	);
}

/**
 * Render article markdown into React nodes.
 *
 * Supported syntax (beyond basic markdown headings/lists/tables/bold/links):
 * - `![alt](src)` or `![alt](src "caption")` — standalone image
 * - `:::info|warning|tip|note|success [title]\n...\n:::` — callout box
 * - `:::tool\nname: X\nlogo: /path\nlink: https://...\ntagline: short\n\nbody...\n:::` — tool card
 * - `:::tools\n{tool1}\n---\n{tool2}\n:::` — grid of tool cards
 */
export default function ArticleContent({ content }: { content: string }) {
	const blocks = parseBlocks(content);

	return (
		<div className="prose prose-gray max-w-none">
			{blocks.map((block, idx) => {
				const key = `b-${idx}`;
				switch (block.kind) {
					case "heading":
						return block.level === 2 ? (
							<h2 key={key} className="mt-8 text-xl font-semibold text-gray-900">
								{renderInlineMarkdown(block.text)}
							</h2>
						) : (
							<h3 key={key} className="mt-6 text-lg font-semibold text-gray-900">
								{renderInlineMarkdown(block.text)}
							</h3>
						);
					case "paragraph": {
						const boldLead = block.text.match(/^\*\*([^*]+)\*\*\s*([\s\S]*)/);
						if (boldLead) {
							const heading = boldLead[1];
							const rest = boldLead[2];
							return (
								<div key={key} className="mt-4">
									<p className="font-semibold text-gray-900">{heading}</p>
									{rest && <p className="mt-1 text-gray-700">{renderInlineMarkdown(rest)}</p>}
								</div>
							);
						}
						return (
							<p key={key} className="mt-4 text-gray-700">
								{renderInlineMarkdown(block.text)}
							</p>
						);
					}
					case "ul":
						return (
							<ul key={key} className="mt-2 list-inside list-disc space-y-1 text-gray-700">
								{block.items.map((item) => (
									<li key={item.slice(0, 80)}>{renderInlineMarkdown(item)}</li>
								))}
							</ul>
						);
					case "ol":
						return (
							<ol key={key} className="mt-2 list-inside list-decimal space-y-1 text-gray-700">
								{block.items.map((item) => (
									<li key={item.slice(0, 80)}>{renderInlineMarkdown(item)}</li>
								))}
							</ol>
						);
					case "table":
						return <MarkdownTable key={key} lines={block.lines} />;
					case "image":
						return (
							<ArticleImage key={key} alt={block.alt} src={block.src} caption={block.caption} />
						);
					case "callout":
						return (
							<Callout key={key} variant={block.variant} title={block.title} body={block.body} />
						);
					case "tool":
						return (
							<ToolCard
								key={key}
								tool={{
									name: block.name,
									logo: block.logo,
									link: block.link,
									tagline: block.tagline,
									body: block.body,
								}}
							/>
						);
					case "toolgrid":
						return (
							<div key={key} className="my-6 grid gap-4 sm:grid-cols-2">
								{block.tools.map((t) => (
									<ToolCard key={`${key}-${t.name}`} tool={t} />
								))}
							</div>
						);
				}
			})}
		</div>
	);
}
