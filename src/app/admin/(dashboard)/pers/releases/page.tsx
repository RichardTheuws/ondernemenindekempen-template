import { sqlite } from "@/lib/db";
import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Persberichten — Admin",
};

interface ReleaseRow {
	id: number;
	title: string;
	subtitle: string | null;
	status: string;
	image_url: string | null;
	sent_at: number | null;
	created_at: number;
	send_count: number;
	published_count: number;
}

const STATUS_LABELS: Record<string, string> = {
	draft: "Concept",
	sent: "Verstuurd",
	archived: "Gearchiveerd",
};

const STATUS_COLORS: Record<string, string> = {
	draft: "bg-gray-100 text-gray-700",
	sent: "bg-emerald-100 text-emerald-800",
	archived: "bg-gray-100 text-gray-500",
};

export default async function ReleasesPage() {
	const releases = sqlite
		.prepare(
			`SELECT pr.*,
				(SELECT COUNT(*) FROM press_sends ps WHERE ps.press_release_id = pr.id AND ps.status != 'pending') as send_count,
				(SELECT COUNT(*) FROM press_sends ps WHERE ps.press_release_id = pr.id AND ps.status = 'published') as published_count
			 FROM press_releases pr
			 ORDER BY pr.created_at DESC`,
		)
		.all() as ReleaseRow[];

	return (
		<div className="space-y-6">
			<div className="flex items-center justify-between">
				<div className="flex items-center gap-4">
					<Link href="/admin/pers" className="text-sm text-gray-500 hover:text-gray-700">
						Pers & Media
					</Link>
					<span className="text-gray-300">/</span>
					<h1 className="text-2xl font-bold text-gray-900">Persberichten</h1>
				</div>
				<Link
					href="/admin/pers/releases/nieuw"
					className="rounded-md bg-gray-900 px-3 py-1.5 text-sm font-medium text-white hover:bg-gray-800"
				>
					Nieuw persbericht
				</Link>
			</div>

			{releases.length === 0 ? (
				<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
					<p className="text-gray-500">Nog geen persberichten aangemaakt</p>
					<Link
						href="/admin/pers/releases/nieuw"
						className="mt-2 inline-block text-sm text-gray-900 underline hover:text-gray-600"
					>
						Maak je eerste persbericht
					</Link>
				</div>
			) : (
				<div className="space-y-3">
					{releases.map((release) => (
						<Link
							key={release.id}
							href={`/admin/pers/releases/${release.id}`}
							className="group block overflow-hidden rounded-lg border border-gray-200 bg-white transition-colors hover:border-gray-300 hover:shadow-sm"
						>
							<div className="flex gap-0">
								{release.image_url && (
									<div className="hidden w-40 shrink-0 sm:block">
										<img
											src={release.image_url}
											alt=""
											width={320}
											height={180}
											className="h-full w-full object-cover"
										/>
									</div>
								)}
								<div className="flex-1 px-4 py-3">
									<div className="flex items-center gap-2">
										<span className="text-sm font-medium text-gray-900 group-hover:text-[#0C7ABF]">
											{release.title}
										</span>
										<span
											className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-medium ${
												STATUS_COLORS[release.status] ?? "bg-gray-100 text-gray-600"
											}`}
										>
											{STATUS_LABELS[release.status] ?? release.status}
										</span>
									</div>
									{release.subtitle && (
										<p className="mt-0.5 text-xs text-gray-500">{release.subtitle}</p>
									)}
									<div className="mt-1 flex items-center gap-4 text-xs text-gray-400">
										<span>
											{new Date(release.created_at * 1000).toLocaleDateString("nl-NL", {
												day: "numeric",
												month: "short",
												year: "numeric",
											})}
										</span>
										{release.send_count > 0 && (
											<span>
												{release.send_count} verstuurd
												{release.published_count > 0 &&
													` · ${release.published_count} gepubliceerd`}
											</span>
										)}
									</div>
								</div>
							</div>
						</Link>
					))}
				</div>
			)}
		</div>
	);
}
