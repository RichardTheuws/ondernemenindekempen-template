export default function Loading() {
	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumb skeleton */}
			<nav className="mb-8">
				<div className="flex flex-wrap items-center gap-2">
					<div className="h-4 w-12 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-4 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-4 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-32 animate-pulse rounded bg-gray-100" />
				</div>
			</nav>

			{/* Header skeleton */}
			<div className="mb-8">
				<div className="h-9 w-56 animate-pulse rounded-lg bg-gray-100" />
				<div className="mt-2 h-5 w-80 animate-pulse rounded-lg bg-gray-100" />
				<div className="mt-1 h-4 w-48 animate-pulse rounded bg-gray-100" />
			</div>

			{/* Subcategories skeleton */}
			<div className="mb-10">
				<div className="mb-4 h-6 w-32 animate-pulse rounded bg-gray-100" />
				<div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
					<div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3">
						<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
						<div className="ml-2 h-5 w-8 animate-pulse rounded-full bg-gray-100" />
					</div>
					<div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3">
						<div className="h-4 w-20 animate-pulse rounded bg-gray-100" />
						<div className="ml-2 h-5 w-8 animate-pulse rounded-full bg-gray-100" />
					</div>
					<div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3">
						<div className="h-4 w-28 animate-pulse rounded bg-gray-100" />
						<div className="ml-2 h-5 w-8 animate-pulse rounded-full bg-gray-100" />
					</div>
					<div className="flex items-center justify-between rounded-lg border border-gray-200 bg-white px-4 py-3">
						<div className="h-4 w-22 animate-pulse rounded bg-gray-100" />
						<div className="ml-2 h-5 w-8 animate-pulse rounded-full bg-gray-100" />
					</div>
				</div>
			</div>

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
