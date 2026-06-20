import { validateProfileSession } from "@/lib/profile-auth";
import { redirect } from "next/navigation";
import OnboardingWizard from "./wizard-client";

export const dynamic = "force-dynamic";

export const metadata = {
	title: "Welkom in de community",
};

export default async function OnboardingPage() {
	const session = await validateProfileSession();
	if (!session) {
		redirect("/profiel/login?return=/community/onboarding");
	}
	return (
		<section aria-labelledby="onboarding-title">
			<h1 id="onboarding-title" className="sr-only">
				Onboarding
			</h1>
			<OnboardingWizard />
		</section>
	);
}
