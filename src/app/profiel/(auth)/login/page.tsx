import type { Metadata } from "next";
import { Suspense } from "react";
import { ProfileLoginForm } from "./login-form";

export const metadata: Metadata = {
	title: "Inloggen | Mijn Profiel",
	robots: { index: false, follow: false },
};

export default async function ProfileLoginPage({
	searchParams,
}: {
	searchParams: Promise<{ bedrijf?: string; vereniging?: string }>;
}) {
	const { bedrijf, vereniging } = await searchParams;
	return (
		<div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
			<div className="w-full max-w-sm">
				<h1 className="mb-2 text-center text-2xl font-bold text-gray-900">Mijn Profiel</h1>
				<p className="mb-8 text-center text-sm text-gray-500">
					{bedrijf
						? "Log in om je profiel in beheer te nemen."
						: "Log in om je bedrijfsprofiel te beheren."}
				</p>
				<Suspense>
					<ProfileLoginForm bedrijf={bedrijf} vereniging={vereniging} />
				</Suspense>
			</div>
		</div>
	);
}
