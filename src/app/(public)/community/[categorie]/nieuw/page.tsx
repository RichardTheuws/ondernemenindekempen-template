import ThreadEditor from "@/components/community/ThreadEditor";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

export const dynamic = "force-dynamic";

type PageProps = {
	params: Promise<{ categorie: string }>;
};

export default async function NewThreadPage({ params }: PageProps) {
	const { categorie } = await params;
	const session = await validateProfileSession();
	if (!session) {
		redirect(`/profiel/login?return=/community/${categorie}/nieuw`);
	}
	const category = sqlite
		.prepare("SELECT id, slug, name FROM forum_categories WHERE slug = ?")
		.get(categorie) as { id: number; slug: string; name: string } | undefined;
	if (!category) notFound();

	return (
		<section aria-labelledby="thread-new-title">
			<nav aria-label="Paden" className="mb-3 text-xs text-gray-500">
				<Link href="/community" className="hover:text-gray-700">
					Community
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<Link href={`/community/${category.slug}`} className="hover:text-gray-700">
					{category.name}
				</Link>
				<span className="mx-2" aria-hidden="true">
					›
				</span>
				<span className="font-medium text-gray-700">Nieuwe thread</span>
			</nav>
			<h1 id="thread-new-title" className="mb-1 text-2xl font-bold text-gray-900 sm:text-3xl">
				Nieuwe thread in {category.name}
			</h1>
			<p className="mb-6 text-sm text-gray-600">
				Houd het respectvol en to-the-point. Je concept wordt automatisch lokaal bewaard.
			</p>
			<ThreadEditor
				categoryId={category.id}
				categorySlug={category.slug}
				categoryName={category.name}
			/>
		</section>
	);
}
