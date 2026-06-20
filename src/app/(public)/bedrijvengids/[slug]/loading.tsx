export default function Loading() {
	return (
		<div className="mx-auto max-w-4xl px-4 py-12 sm:px-6 lg:px-8">
			{/* Breadcrumb skeleton */}
			<nav className="mb-8">
				<div className="flex items-center gap-2">
					<div className="h-4 w-12 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-4 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-4 animate-pulse rounded bg-gray-100" />
					<div className="h-4 w-36 animate-pulse rounded bg-gray-100" />
				</div>
			</nav>

			{/* Header skeleton */}
			<div className="mb-8 flex items-start gap-6">
				<div className="h-20 w-20 shrink-0 animate-pulse rounded-lg bg-gray-100" />
				<div className="flex-1">
					<div className="h-8 w-64 animate-pulse rounded-lg bg-gray-100" />
					<div className="mt-3 h-5 w-96 animate-pulse rounded-lg bg-gray-100" />
				</div>
			</div>

			<div className="grid grid-cols-1 gap-8 lg:grid-cols-3">
				{/* Main content skeleton */}
				<div className="lg:col-span-2">
					{/* Description section */}
					<div className="mb-8">
						<div className="mb-4 h-6 w-36 animate-pulse rounded bg-gray-100" />
						<div className="space-y-2">
							<div className="h-4 w-full animate-pulse rounded bg-gray-100" />
							<div className="h-4 w-full animate-pulse rounded bg-gray-100" />
							<div className="h-4 w-5/6 animate-pulse rounded bg-gray-100" />
							<div className="h-4 w-4/6 animate-pulse rounded bg-gray-100" />
						</div>
					</div>

					{/* Categories section */}
					<div className="mb-8">
						<div className="mb-3 h-6 w-28 animate-pulse rounded bg-gray-100" />
						<div className="flex flex-wrap gap-2">
							<div className="h-7 w-24 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-28 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-20 animate-pulse rounded-full bg-gray-100" />
						</div>
					</div>

					{/* Tags section */}
					<div className="mb-8">
						<div className="mb-3 h-6 w-48 animate-pulse rounded bg-gray-100" />
						<div className="flex flex-wrap gap-2">
							<div className="h-7 w-20 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-16 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-24 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-18 animate-pulse rounded-full bg-gray-100" />
							<div className="h-7 w-22 animate-pulse rounded-full bg-gray-100" />
						</div>
					</div>

					{/* Map section */}
					<div>
						<div className="mb-3 h-6 w-20 animate-pulse rounded bg-gray-100" />
						<div className="h-64 w-full animate-pulse rounded-lg bg-gray-100" />
						<div className="mt-2 h-4 w-56 animate-pulse rounded bg-gray-100" />
					</div>
				</div>

				{/* Sidebar skeleton */}
				<aside className="lg:col-span-1">
					<div className="rounded-lg border border-gray-200 bg-white p-6">
						<div className="mb-4 h-6 w-36 animate-pulse rounded bg-gray-100" />
						<div className="space-y-4">
							<div className="flex gap-3">
								<div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded bg-gray-100" />
								<div className="h-4 w-full animate-pulse rounded bg-gray-100" />
							</div>
							<div className="flex gap-3">
								<div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded bg-gray-100" />
								<div className="h-4 w-3/4 animate-pulse rounded bg-gray-100" />
							</div>
							<div className="flex gap-3">
								<div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded bg-gray-100" />
								<div className="h-4 w-5/6 animate-pulse rounded bg-gray-100" />
							</div>
							<div className="flex gap-3">
								<div className="mt-0.5 h-5 w-5 shrink-0 animate-pulse rounded bg-gray-100" />
								<div className="h-4 w-2/3 animate-pulse rounded bg-gray-100" />
							</div>
						</div>
						{/* Registration section */}
						<div className="mt-6 border-t border-gray-200 pt-4">
							<div className="mb-2 h-4 w-24 animate-pulse rounded bg-gray-100" />
							<div className="space-y-1.5">
								<div className="flex justify-between">
									<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
									<div className="h-4 w-20 animate-pulse rounded bg-gray-100" />
								</div>
								<div className="flex justify-between">
									<div className="h-4 w-24 animate-pulse rounded bg-gray-100" />
									<div className="h-4 w-28 animate-pulse rounded bg-gray-100" />
								</div>
							</div>
						</div>
					</div>
				</aside>
			</div>
		</div>
	);
}
