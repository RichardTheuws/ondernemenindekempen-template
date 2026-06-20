import CommunitySearch from "./search-client";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Zoeken in de community",
	description: "Zoek door threads en reacties in de community.",
};

type PageProps = {
	searchParams: Promise<{ q?: string; type?: string }>;
};

export default async function CommunitySearchPage({ searchParams }: PageProps) {
	const search = await searchParams;
	return (
		<section aria-labelledby="search-title">
			<h1 id="search-title" className="mb-4 text-2xl font-bold text-gray-900 sm:text-3xl">
				Zoeken in de community
			</h1>
			<CommunitySearch initialQuery={search.q ?? ""} initialType={search.type ?? ""} />
		</section>
	);
}
