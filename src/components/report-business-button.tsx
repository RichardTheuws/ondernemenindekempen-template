"use client";

import { useState } from "react";
import ReportBusinessModal from "./report-business-modal";

interface ReportBusinessButtonProps {
	entityType: string;
	entityId: number;
	entityName: string;
}

export default function ReportBusinessButton({
	entityType,
	entityId,
	entityName,
}: ReportBusinessButtonProps) {
	const [isOpen, setIsOpen] = useState(false);

	return (
		<>
			<button
				type="button"
				onClick={() => setIsOpen(true)}
				className="inline-flex items-center gap-1.5 text-sm text-gray-700 underline underline-offset-2 hover:text-gray-900"
			>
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
						d="M9.879 7.519c1.171-1.025 3.071-1.025 4.242 0 1.172 1.025 1.172 2.687 0 3.712-.203.179-.43.326-.67.442-.745.361-1.45.999-1.45 1.827v.75M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9 5.25h.008v.008H12v-.008z"
					/>
				</svg>
				Onjuiste gegevens of bezwaar
			</button>
			<ReportBusinessModal
				entityType={entityType}
				entityId={entityId}
				entityName={entityName}
				isOpen={isOpen}
				onClose={() => setIsOpen(false)}
			/>
		</>
	);
}
