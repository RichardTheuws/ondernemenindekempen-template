import { PasswordForm } from "./password-form";

export default function InstellingenPage() {
	return (
		<div className="space-y-8">
			<h1 className="text-2xl font-bold text-gray-900">Instellingen</h1>

			<div className="rounded-lg border border-gray-200 bg-white p-6">
				<h2 className="text-lg font-semibold text-gray-900">Wachtwoord wijzigen</h2>
				<p className="mt-1 text-sm text-gray-500">Wijzig het wachtwoord van je admin account.</p>
				<div className="mt-6">
					<PasswordForm />
				</div>
			</div>
		</div>
	);
}
