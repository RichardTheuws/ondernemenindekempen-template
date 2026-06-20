import NewListingForm from "@/app/(public)/vraag-en-aanbod/nieuw/new-listing-form";
import { isClassifiedsEnabled } from "@/lib/classifieds/feature-flag";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
	title: "Nieuwe plaatsing | Vraag & aanbod",
	description: "Plaats een nieuwe vraag, aanbod, overstock of overflow-werk in OidK.",
	robots: { index: false, follow: false },
};

export default async function NewListingPage() {
	const enabled = await isClassifiedsEnabled();
	if (!enabled) {
		return (
			<section className="mx-auto max-w-3xl py-12">
				<h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">Vraag & aanbod</h1>
				<p className="mt-4 text-sm text-gray-700">
					Deze feature staat uit. Kom later terug of bekijk{" "}
					<Link href="/community" className="font-medium text-[#0C7ABF] underline">
						de community
					</Link>
					.
				</p>
			</section>
		);
	}
	const session = await validateProfileSession();
	if (!session) {
		redirect("/profiel/login?return=/vraag-en-aanbod/nieuw");
	}

	const categories = sqlite
		.prepare("SELECT id, name FROM categories WHERE parent_id IS NULL ORDER BY name ASC")
		.all() as Array<{ id: number; name: string }>;
	const gemeenten = sqlite
		.prepare("SELECT slug, name FROM gemeenten ORDER BY name ASC")
		.all() as Array<{ slug: string; name: string }>;

	return (
		<section className="mx-auto max-w-3xl px-4 pb-24 pt-8 sm:px-6 lg:px-8">
			<nav aria-label="Paden" className="mb-4 text-xs text-gray-500">
				<Link href="/vraag-en-aanbod" className="hover:text-gray-700">
					Vraag & aanbod
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">Nieuwe plaatsing</span>
			</nav>
			<header className="mb-7 overflow-hidden rounded-2xl border border-[#E8D5B7]/50 bg-gradient-to-br from-[#FDF8F3] to-[#FAFAF8] p-6 sm:p-7">
				<h1 className="text-2xl font-bold tracking-tight text-gray-900 sm:text-3xl">
					Nieuwe plaatsing
				</h1>
				<p className="mt-2 text-sm leading-relaxed text-gray-700">
					Geen commissie, geen transactie-afhandeling. Ondernemers nemen direct contact met elkaar
					op. Je kunt altijd later verlengen of sluiten vanuit je dashboard.
				</p>
			</header>
			<div>
				<NewListingForm categories={categories} gemeenten={gemeenten} />
			</div>
		</section>
	);
}
