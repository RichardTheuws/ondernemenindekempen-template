export default function Loading() {
	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumb skeleton */}
			<nav className="mb-6">
				<div className="flex items-center gap-1.5">
					<div className="h-4 w-12 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-2 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-16 animate-pulse rounded bg-gray-100" />
				</div>
			</nav>

			{/* Header skeleton */}
			<div className="mb-8">
				<div className="h-9 w-32 animate-pulse rounded-lg bg-gray-100" />
				<div className="mt-2 flex items-center gap-2">
					<div className="h-5 w-80 animate-pulse rounded-lg bg-gray-100" />
					<div className="h-5 w-24 animate-pulse rounded bg-gray-100" />
				</div>
			</div>

			{/* News card grid */}
			<div className="grid gap-6 md:grid-cols-2">
				{[0, 1, 2, 3].map((i) => (
					<div key={i} className="rounded-lg border border-gray-200 bg-white p-6">
						{/* Image placeholder */}
						<div className="mb-4 h-48 w-full animate-pulse rounded-md bg-gray-100" />
						{/* Meta line */}
						<div className="mb-2 flex items-center gap-2">
							<div className="h-3 w-28 animate-pulse rounded bg-gray-100" />
							<div className="h-3 w-2 animate-pulse rounded bg-gray-100" />
							<div className="h-3 w-24 animate-pulse rounded bg-gray-100" />
						</div>
						{/* Title */}
						<div className="h-6 w-4/5 animate-pulse rounded bg-gray-100" />
						{/* Excerpt */}
						<div className="mt-2 space-y-1.5">
							<div className="h-3.5 w-full animate-pulse rounded bg-gray-100" />
							<div className="h-3.5 w-full animate-pulse rounded bg-gray-100" />
							<div className="h-3.5 w-2/3 animate-pulse rounded bg-gray-100" />
						</div>
					</div>
				))}
			</div>
		</div>
	);
}
