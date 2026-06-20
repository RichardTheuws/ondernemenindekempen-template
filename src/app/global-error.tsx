"use client";

import { useEffect } from "react";

export default function GlobalError({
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
		<html lang="nl">
			<body>
				<div className="flex min-h-[50vh] items-center justify-center px-4">
					<div className="text-center">
						<h1 className="text-2xl font-bold text-gray-900">Er ging iets mis</h1>
						<p className="mt-2 text-sm text-gray-600">
							Er is een onverwachte fout opgetreden. Probeer het opnieuw.
						</p>
						<button
							type="button"
							onClick={reset}
							className="mt-4 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
						>
							Opnieuw proberen
						</button>
					</div>
				</div>
			</body>
		</html>
	);
}
