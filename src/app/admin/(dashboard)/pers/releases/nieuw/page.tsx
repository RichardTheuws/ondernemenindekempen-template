import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
	title: "Nieuw persbericht — Admin",
};

export default function NieuwPersberichtPage() {
	return (
		<div className="mx-auto max-w-3xl space-y-6">
			<div className="flex items-center gap-4">
				<Link href="/admin/pers/releases" className="text-sm text-gray-500 hover:text-gray-700">
					Persberichten
				</Link>
				<span className="text-gray-300">/</span>
				<h1 className="text-2xl font-bold text-gray-900">Nieuw persbericht</h1>
			</div>

			<form action="/api/admin/pers/release" method="POST" className="space-y-4">
				<div>
					<label htmlFor="title" className="block text-sm font-medium text-gray-700">
						Titel *
					</label>
					<input
						id="title"
						name="title"
						type="text"
						required
						placeholder="bijv. Ondernemen in de Kempen bereikt 32.000 bedrijfsprofielen"
						className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>

				<div>
					<label htmlFor="subtitle" className="block text-sm font-medium text-gray-700">
						Subtitel
					</label>
					<input
						id="subtitle"
						name="subtitle"
						type="text"
						placeholder="bijv. Gratis bedrijvengids voor de Kempen nu het grootste regionale platform"
						className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 text-sm"
					/>
				</div>

				<div>
					<label htmlFor="content" className="block text-sm font-medium text-gray-700">
						Inhoud *
					</label>
					<p className="text-xs text-gray-500">
						Schrijf het persbericht in platte tekst. Alinea&apos;s worden gescheiden door een lege
						regel.
					</p>
					<textarea
						id="content"
						name="content"
						required
						rows={20}
						className="mt-1 w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm"
					/>
				</div>

				<div className="flex items-center gap-3">
					<button
						type="submit"
						className="rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
					>
						Opslaan als concept
					</button>
					<Link href="/admin/pers/releases" className="text-sm text-gray-500 hover:text-gray-700">
						Annuleren
					</Link>
				</div>
			</form>
		</div>
	);
}
