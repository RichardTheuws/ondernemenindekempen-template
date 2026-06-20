"use client";

import { useEffect } from "react";

export default function AdminError({
	error,
	reset,
}: {
	error: Error & { digest?: string };
	reset: () => void;
}) {
	useEffect(() => {
		console.error("Error boundary caught:", error);
	}, [error]);

	return (
		<div className="flex min-h-[50vh] items-center justify-center px-4">
			<div className="text-center">
				<h1 className="text-lg font-bold text-gray-900">Fout in admin</h1>
				<p className="mt-2 text-sm text-gray-600">Er is een onverwachte fout opgetreden.</p>
				{error.digest && <p className="mt-1 text-xs text-gray-400">Referentie: {error.digest}</p>}
				<button
					type="button"
					onClick={reset}
					className="mt-4 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
				>
					Opnieuw proberen
				</button>
			</div>
		</div>
	);
}
