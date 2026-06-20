import type { Metadata } from "next";
import { AdminResetForm } from "./reset-form";

export const metadata: Metadata = {
	title: "Wachtwoord vergeten | Admin",
	robots: { index: false, follow: false },
};

export default function AdminWachtwoordVergetenPage() {
	return (
		<div className="flex min-h-screen items-center justify-center bg-gray-50 px-4">
			<div className="w-full max-w-sm">
				<h1 className="mb-2 text-center text-2xl font-bold text-gray-900">Wachtwoord vergeten</h1>
				<p className="mb-8 text-center text-sm text-gray-500">
					Herstel je admin wachtwoord via e-mail.
				</p>
				<AdminResetForm />
			</div>
		</div>
	);
}
