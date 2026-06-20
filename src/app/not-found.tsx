import Link from "next/link";

export default function NotFound() {
	return (
		<div className="flex min-h-[60vh] flex-col items-center justify-center px-4 py-16 text-center">
			<p className="text-sm font-medium text-gray-400">404</p>
			<h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">Pagina niet gevonden</h1>
			<p className="mt-4 max-w-md text-gray-600">
				De pagina die u zoekt bestaat niet of is verplaatst.
			</p>
			<div className="mt-8">
				<Link
					href="/"
					className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
				>
					<svg
						aria-hidden="true"
						className="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
					>
						<path
							strokeLinecap="round"
							strokeLinejoin="round"
							d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
						/>
					</svg>
					Terug naar homepage
				</Link>
			</div>
		</div>
	);
}
