export default function Loading() {
	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumb skeleton */}
			<nav className="mb-6">
				<div className="flex items-center gap-1.5">
					<div className="h-4 w-12 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-2 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
				</div>
			</nav>

			{/* Header skeleton */}
			<div className="mb-8">
				<div className="h-9 w-64 animate-pulse rounded-lg bg-gray-100" />
				<div className="mt-2 h-5 w-96 animate-pulse rounded-lg bg-gray-100" />
			</div>

			{/* Filter bar skeleton */}
			<div className="mb-6 flex flex-col gap-3 sm:flex-row">
				<div className="h-10 w-full animate-pulse rounded-lg bg-gray-100 sm:w-40" />
				<div className="h-10 w-full animate-pulse rounded-lg bg-gray-100 sm:w-36" />
				<div className="h-10 w-full animate-pulse rounded-lg bg-gray-100 sm:w-32" />
			</div>

			{/* Toggle + count skeleton */}
			<div className="mb-4 flex items-center justify-between">
				<div className="h-4 w-40 animate-pulse rounded bg-gray-100" />
				<div className="flex gap-2">
					<div className="h-8 w-24 animate-pulse rounded-md bg-gray-100" />
					<div className="h-8 w-24 animate-pulse rounded-md bg-gray-100" />
				</div>
			</div>

			{/* Event list items */}
			<div className="space-y-4">
				{[0, 1, 2, 3].map((i) => (
					<div key={i} className="flex gap-5 rounded-lg border border-gray-200 bg-white p-5">
						{/* Date box */}
						<div className="flex h-14 w-14 shrink-0 flex-col items-center justify-center rounded-lg bg-gray-100">
							<div className="h-5 w-6 animate-pulse rounded bg-gray-200" />
							<div className="mt-1 h-3 w-8 animate-pulse rounded bg-gray-200" />
						</div>
						{/* Content */}
						<div className="min-w-0 flex-1">
							<div className="flex items-center gap-2">
								<div className="h-5 w-48 animate-pulse rounded bg-gray-100" />
								<div className="h-5 w-20 animate-pulse rounded bg-gray-100" />
							</div>
							<div className="mt-2 flex items-center gap-3">
								<div className="h-3.5 w-28 animate-pulse rounded bg-gray-100" />
								<div className="h-3.5 w-24 animate-pulse rounded bg-gray-100" />
								<div className="h-3.5 w-32 animate-pulse rounded bg-gray-100" />
							</div>
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
