import ThreadCard from "@/components/community/ThreadCard";
import type { MySubscriptionsResponse } from "@/lib/community/types";
import { headers } from "next/headers";
import Link from "next/link";
import { redirect } from "next/navigation";
import SubscriptionManager from "./manager-client";

export const dynamic = "force-dynamic";

async function fetchMine(): Promise<MySubscriptionsResponse | null> {
	try {
		const h = await headers();
		const cookie = h.get("cookie") ?? "";
		const base = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
		const res = await fetch(`${base}/api/community/subscriptions`, {
			headers: { cookie },
			cache: "no-store",
		});
		if (!res.ok) return null;
		return (await res.json()) as MySubscriptionsResponse;
	} catch {
		return null;
	}
}

export default async function MySubscriptionsPage() {
	const data = await fetchMine();
	if (!data) {
		redirect("/profiel/login?return=/community/mijn-abonnementen");
	}
	return (
		<section aria-labelledby="subs-title">
			<h1 id="subs-title" className="mb-4 text-2xl font-bold text-gray-900 sm:text-3xl">
				Mijn abonnementen
			</h1>
			<p className="mb-6 text-sm text-gray-600">
				Je volgt {data.categories.length}{" "}
				{data.categories.length === 1 ? "categorie" : "categorieën"} en {data.threads.length}{" "}
				{data.threads.length === 1 ? "thread" : "threads"}.
			</p>

			<section className="mb-8">
				<h2 className="mb-3 text-lg font-semibold text-gray-900">Categorieën</h2>
				{data.categories.length === 0 ? (
					<p className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4 text-sm text-gray-700">
						Je volgt nog geen categorieën.{" "}
						<Link href="/community" className="font-medium text-[#0C7ABF] underline">
							Bekijk alle categorieën
						</Link>
						.
					</p>
				) : (
					<ul className="space-y-3">
						{data.categories.map((item) => (
							<li key={item.category.id} className="rounded-lg border border-gray-200 bg-white p-4">
								<div className="flex flex-wrap items-center justify-between gap-3">
									<div>
										<Link
											href={`/community/${item.category.slug}`}
											className="font-semibold text-gray-900 hover:text-[#0C7ABF]"
										>
											{item.category.name}
										</Link>
										<p className="text-xs text-gray-500">{item.category.threadCount} threads</p>
									</div>
									<SubscriptionManager
										targetType="category"
										targetId={item.category.id}
										initial={{
											notificationLevel: item.subscription.notificationLevel,
											digestFrequency: item.subscription.digestFrequency,
										}}
									/>
								</div>
							</li>
						))}
					</ul>
				)}
			</section>

			<section>
				<h2 className="mb-3 text-lg font-semibold text-gray-900">Threads</h2>
				{data.threads.length === 0 ? (
					<p className="rounded-lg border border-gray-200 bg-[#FDF8F3] p-4 text-sm text-gray-700">
						Je volgt nog geen threads.
					</p>
				) : (
					<div className="space-y-3 sm:space-y-4">
						{data.threads.map((item) => (
							<div key={item.thread.id} className="space-y-2">
								<ThreadCard thread={item.thread} />
								<div className="flex justify-end">
									<SubscriptionManager
										targetType="thread"
										targetId={item.thread.id}
										initial={{
											notificationLevel: item.subscription.notificationLevel,
											digestFrequency: item.subscription.digestFrequency,
										}}
									/>
								</div>
							</div>
						))}
					</div>
				)}
			</section>
		</section>
	);
}
