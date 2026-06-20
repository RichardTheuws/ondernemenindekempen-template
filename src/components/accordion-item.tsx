"use client";

import { useState } from "react";

export function AccordionItem({
	question,
	children,
}: {
	question: string;
	children: React.ReactNode;
}) {
	const [open, setOpen] = useState(false);

	return (
		<div className="border-b border-gray-200">
			<button
				type="button"
				onClick={() => setOpen(!open)}
				className="flex w-full items-center justify-between py-4 text-left"
				aria-expanded={open}
			>
				<span className="text-[15px] font-medium text-gray-900">{question}</span>
				<svg
					aria-hidden="true"
					className={`h-5 w-5 shrink-0 text-gray-400 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					<path strokeLinecap="round" strokeLinejoin="round" d="m19.5 8.25-7.5 7.5-7.5-7.5" />
				</svg>
			</button>
			{open && <div className="pb-4 text-sm leading-relaxed text-gray-600">{children}</div>}
		</div>
	);
}
