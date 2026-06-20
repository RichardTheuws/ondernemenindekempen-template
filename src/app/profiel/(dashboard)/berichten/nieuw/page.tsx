import { trackPageView } from "@/lib/analytics";
import { sqlite } from "@/lib/db";
import { validateProfileSession } from "@/lib/profile-auth";
import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { NewConversationForm } from "./new-conversation-form";

export const metadata: Metadata = {
	title: "Nieuw bericht",
	robots: { index: false, follow: false },
};

interface ProfileNameRow {
	id: number;
	name: string;
}

interface PageProps {
	searchParams: Promise<{ admin?: string; recipient?: string; subject?: string }>;
}

export default async function NewConversationPage({ searchParams }: PageProps) {
	const user = await validateProfileSession();
	if (!user) redirect("/profiel/login");

	await trackPageView("/profiel/berichten/nieuw");

	const search = await searchParams;

	let recipientId: number | undefined;
	let recipientName: string | undefined;
	let defaultSubject: string | undefined;

	if (search.admin === "true") {
		recipientId = 0;
		recipientName = "Richard - OidK";
	} else if (search.recipient) {
		const id = Number.parseInt(search.recipient, 10);
		if (!Number.isNaN(id) && id !== user.id) {
			if (id === 0) {
				recipientId = 0;
				recipientName = "Richard - OidK";
			} else {
				const profile = sqlite
					.prepare("SELECT id, name FROM profile_users WHERE id = ? AND status = 'active'")
					.get(id) as ProfileNameRow | undefined;
				if (profile) {
					recipientId = profile.id;
					recipientName = profile.name;
				}
			}
		}
	}

	if (search.subject) {
		defaultSubject = search.subject.slice(0, 200);
	}

	return (
		<div>
			<div className="mb-6">
				<Link
					href="/profiel/berichten"
					className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700"
				>
					<svg
						className="h-4 w-4"
						fill="none"
						viewBox="0 0 24 24"
						strokeWidth={1.5}
						stroke="currentColor"
						aria-hidden="true"
					>
						<path strokeLinecap="round" strokeLinejoin="round" d="M15.75 19.5 8.25 12l7.5-7.5" />
					</svg>
					Terug naar berichten
				</Link>
				<h1 className="mt-2 text-2xl font-bold text-gray-900">Nieuw bericht</h1>
				<p className="mt-1 text-sm text-gray-500">Start een nieuw gesprek.</p>
			</div>

			<div className="rounded-xl border border-gray-200 bg-white p-6 shadow-sm">
				<NewConversationForm
					recipientId={recipientId}
					recipientName={recipientName}
					defaultSubject={defaultSubject}
				/>
			</div>
		</div>
	);
}
