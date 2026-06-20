import { db } from "@/lib/db";
import { feedSources } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { EditFeedForm } from "./edit-feed-form";

interface PageProps {
	params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: PageProps) {
	const { id } = await params;
	const source = db
		.select({ name: feedSources.name })
		.from(feedSources)
		.where(eq(feedSources.id, Number(id)))
		.get();

	return { title: source ? `${source.name} bewerken | Admin` : "Niet gevonden" };
}

export default async function EditFeedPage({ params }: PageProps) {
	const { id } = await params;
	const source = db
		.select()
		.from(feedSources)
		.where(eq(feedSources.id, Number(id)))
		.get();

	if (!source) notFound();

	return (
		<div className="mx-auto max-w-2xl">
			<h1 className="text-2xl font-bold text-gray-900">Feed bewerken</h1>
			<p className="mt-1 text-sm text-gray-500">Wijzig de instellingen van deze feed bron.</p>
			<EditFeedForm source={source} />
		</div>
	);
}
