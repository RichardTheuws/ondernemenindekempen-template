import { db } from "@/lib/db";
import { profileUsers } from "@/lib/db/schema";
import { validateProfileSession } from "@/lib/profile-auth";
import { getTelegramLink } from "@/lib/telegram-link";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { PasswordForm } from "./password-form";
import { PersonalInfoForm } from "./personal-info-form";
import { TelegramLinkSection } from "./telegram-link-section";

export const metadata: Metadata = {
	title: "Instellingen | Mijn Profiel",
	robots: { index: false, follow: false },
};

export default async function InstellingenPage() {
	const session = await validateProfileSession();
	if (!session) redirect("/profiel/login");

	const user = db
		.select({
			name: profileUsers.name,
			email: profileUsers.email,
			phone: profileUsers.phone,
		})
		.from(profileUsers)
		.where(eq(profileUsers.id, session.id))
		.get();

	if (!user) redirect("/profiel/login");

	const telegramLink = getTelegramLink(session.id);

	return (
		<div className="mx-auto max-w-2xl px-4 py-12 sm:px-6 lg:px-8">
			<h1 className="text-2xl font-bold text-gray-900">Instellingen</h1>
			<p className="mt-1 text-sm text-gray-500">Beheer je persoonlijke gegevens en wachtwoord.</p>

			<div className="mt-8 space-y-10">
				<PersonalInfoForm name={user.name} email={user.email ?? ""} phone={user.phone} />
				<TelegramLinkSection
					linked={telegramLink !== null}
					telegramUsername={telegramLink?.telegramUsername ?? null}
				/>
				<PasswordForm />
			</div>
		</div>
	);
}
