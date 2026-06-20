export default function Loading() {
	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Header skeleton */}
			<div className="mb-8">
				<div className="h-9 w-48 animate-pulse rounded-lg bg-gray-100" />
				<div className="mt-2 h-5 w-80 animate-pulse rounded-lg bg-gray-100" />
			</div>
			{/* Search bar skeleton */}
			<div className="mb-8 flex flex-col gap-4 sm:flex-row">
				<div className="h-11 flex-1 animate-pulse rounded-lg bg-gray-100" />
				<div className="h-11 w-48 animate-pulse rounded-lg bg-gray-100" />
			</div>
			{/* Result count */}
			<div className="mb-6 h-5 w-40 animate-pulse rounded-lg bg-gray-100" />
			{/* Card grid */}
			<div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
				{[0, 1, 2, 3, 4, 5].map((i) => (
					<div key={i} className="rounded-lg border border-gray-200 bg-white p-6">
						<div className="flex items-start gap-4">
							<div className="h-12 w-12 shrink-0 animate-pulse rounded-md bg-gray-100" />
							<div className="min-w-0 flex-1">
								<div className="h-4 w-32 animate-pulse rounded bg-gray-100" />
								<div className="mt-2 h-3 w-20 animate-pulse rounded bg-gray-100" />
								<div className="mt-3 h-3 w-full animate-pulse rounded bg-gray-100" />
								<div className="mt-1 h-3 w-3/4 animate-pulse rounded bg-gray-100" />
							</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
