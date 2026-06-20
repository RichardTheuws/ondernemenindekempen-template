"use client";

import { useRef, useState } from "react";
import type { FormEvent } from "react";

interface FormErrors {
	[key: string]: string;
}

export default function AanmeldenForm() {
	const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
	const [errors, setErrors] = useState<FormErrors>({});
	const [serverError, setServerError] = useState("");
	const formRef = useRef<HTMLFormElement>(null);

	async function handleSubmit(e: FormEvent<HTMLFormElement>) {
		e.preventDefault();
		setErrors({});
		setServerError("");
		setStatus("submitting");

		const formData = new FormData(e.currentTarget);
		const data = Object.fromEntries(formData.entries());

		// Client-side validation
		const newErrors: FormErrors = {};
		if (!data.name || (data.name as string).trim().length < 2)
			newErrors.name = "Bedrijfsnaam is verplicht";
		// KvK/ondernemingsnummer is optioneel; valideer alleen het formaat indien ingevuld.
		// NL KvK = 8 cijfers, BE ondernemingsnummer (KBO) = 10 cijfers.
		const kvkValue = ((data.kvk as string) ?? "").trim();
		if (kvkValue) {
			const kvkDigits = kvkValue.replace(/\\D/g, "");
			if (kvkDigits.length !== 8 && kvkDigits.length !== 10)
				newErrors.kvk =
					"Vul een geldig KvK-nummer (8 cijfers) of Belgisch ondernemingsnummer (10 cijfers) in, of laat leeg";
		}
		if (!data.contactPerson || (data.contactPerson as string).trim().length < 2)
			newErrors.contactPerson = "Contactpersoon is verplicht";
		if (!data.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email as string))
			newErrors.email = "Geldig e-mailadres is verplicht";
		if (!data.phone || (data.phone as string).trim().length < 8)
			newErrors.phone = "Telefoonnummer is verplicht";
		if (!data.street || (data.street as string).trim().length < 3)
			newErrors.street = "Straat + huisnummer is verplicht";
		if (!data.postalCode || (data.postalCode as string).trim().length < 4)
			newErrors.postalCode = "Postcode is verplicht";
		if (!data.city || (data.city as string).trim().length < 2)
			newErrors.city = "Plaats is verplicht";
		if (!data.shortDescription || (data.shortDescription as string).trim().length < 10)
			newErrors.shortDescription = "Korte beschrijving is verplicht (min. 10 karakters)";
		if (!data.longDescription || (data.longDescription as string).trim().length < 50)
			newErrors.longDescription = "Omschrijving is verplicht (min. 50 karakters)";
		if (data.consent !== "on")
			newErrors.consent =
				"Je moet akkoord gaan met het privacybeleid en de gebruiksvoorwaarden om je bedrijf aan te melden";

		if (Object.keys(newErrors).length > 0) {
			setErrors(newErrors);
			setStatus("idle");
			const firstErrorField = Object.keys(newErrors)[0];
			if (firstErrorField) {
				const el = formRef.current?.querySelector<HTMLElement>(`[name="${firstErrorField}"]`);
				el?.scrollIntoView({ behavior: "smooth", block: "center" });
				el?.focus?.({ preventScroll: true });
			}
			return;
		}

		try {
			const res = await fetch("/api/aanmelden", {
				method: "POST",
				headers: { "Content-Type": "application/json" },
				body: JSON.stringify(data),
			});

			if (!res.ok) {
				const body = await res.json().catch(() => ({}));
				throw new Error(body.error ?? "Er ging iets mis bij het versturen");
			}

			setStatus("success");
			formRef.current?.reset();
		} catch (err) {
			setServerError(err instanceof Error ? err.message : "Onbekende fout");
			setStatus("error");
		}
	}

	if (status === "success") {
		return (
			<div className="rounded-lg border border-gray-200 bg-white p-8 text-center">
				<svg
					aria-hidden="true"
					className="mx-auto h-12 w-12 text-green-500"
					fill="none"
					viewBox="0 0 24 24"
					strokeWidth={1.5}
					stroke="currentColor"
				>
					<path
						strokeLinecap="round"
						strokeLinejoin="round"
						d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
					/>
				</svg>
				<h2 className="mt-4 text-2xl font-bold text-gray-900">Bedankt voor je aanmelding</h2>
				<p className="mt-2 text-gray-600">
					Je bedrijfsgegevens worden gecontroleerd. Na goedkeuring is je profiel zichtbaar op de
					site. Dit kan enkele werkdagen duren.
				</p>
			</div>
		);
	}

	return (
		<>
			{serverError && (
				<div className="mt-6 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
					{serverError}
				</div>
			)}

			<form ref={formRef} onSubmit={handleSubmit} className="mt-8 space-y-6">
				{/* Bedrijfsgegevens */}
				<fieldset>
					<legend className="text-lg font-semibold text-gray-900">Bedrijfsgegevens</legend>
					<div className="mt-4 space-y-4">
						<Field
							label="Bedrijfsnaam"
							name="name"
							required
							error={errors.name}
							placeholder="Je bedrijfsnaam"
						/>
						<div className="grid gap-4 sm:grid-cols-2">
							<Field
								label="KvK- of ondernemingsnummer"
								name="kvk"
								error={errors.kvk}
								placeholder="12345678 (NL) of 0123.456.789 (BE)"
							/>
							<Field label="BTW-nummer" name="btw" placeholder="NL000000000B01" />
						</div>
					</div>
				</fieldset>

				{/* Contactgegevens */}
				<fieldset>
					<legend className="text-lg font-semibold text-gray-900">Contactgegevens</legend>
					<div className="mt-4 space-y-4">
						<Field
							label="Contactpersoon"
							name="contactPerson"
							required
							error={errors.contactPerson}
							placeholder="Volledige naam"
						/>
						<div className="grid gap-4 sm:grid-cols-2">
							<Field
								label="E-mailadres"
								name="email"
								type="email"
								required
								error={errors.email}
								placeholder="info@uwbedrijf.nl"
							/>
							<Field
								label="Telefoon"
								name="phone"
								type="tel"
								required
								error={errors.phone}
								placeholder="040-1234567"
							/>
						</div>
						<Field label="Website" name="website" placeholder="https://www.uwbedrijf.nl" />
					</div>
				</fieldset>

				{/* Adres */}
				<fieldset>
					<legend className="text-lg font-semibold text-gray-900">Vestigingsadres</legend>
					<div className="mt-4 space-y-4">
						<Field
							label="Straat + huisnummer"
							name="street"
							required
							error={errors.street}
							placeholder="Hoofdstraat 1"
						/>
						<div className="grid gap-4 sm:grid-cols-2">
							<Field
								label="Postcode"
								name="postalCode"
								required
								error={errors.postalCode}
								placeholder="5531 AA"
							/>
							<Field label="Plaats" name="city" required error={errors.city} placeholder="Bladel" />
						</div>
					</div>
				</fieldset>

				{/* Beschrijving */}
				<fieldset>
					<legend className="text-lg font-semibold text-gray-900">Bedrijfsbeschrijving</legend>
					<div className="mt-4 space-y-4">
						<div>
							<label htmlFor="shortDescription" className="block text-sm font-medium text-gray-700">
								Korte beschrijving <span className="text-red-500">*</span>
							</label>
							<p className="text-xs text-gray-500">
								Beschrijf je bedrijf in maximaal 140 karakters.
							</p>
							<input
								id="shortDescription"
								name="shortDescription"
								type="text"
								maxLength={140}
								required
								className={`mt-1 block w-full rounded-lg border ${errors.shortDescription ? "border-red-300" : "border-gray-200"} px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400`}
								placeholder="Je kernactiviteit in een zin"
							/>
							{errors.shortDescription && (
								<p className="mt-1 text-xs text-red-600">{errors.shortDescription}</p>
							)}
						</div>

						<div>
							<label htmlFor="longDescription" className="block text-sm font-medium text-gray-700">
								Omschrijving <span className="text-red-500">*</span>
							</label>
							<p className="text-xs text-gray-500">
								Vertel meer over je bedrijf en bedrijfsactiviteiten. Hoe completer, hoe beter
								vindbaar.
							</p>
							<textarea
								id="longDescription"
								name="longDescription"
								rows={6}
								required
								className={`mt-1 block w-full rounded-lg border ${errors.longDescription ? "border-red-300" : "border-gray-200"} px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400`}
								placeholder="Vertel meer over je bedrijf, diensten en producten..."
							/>
							{errors.longDescription && (
								<p className="mt-1 text-xs text-red-600">{errors.longDescription}</p>
							)}
						</div>

						<Field
							label="Producten / Activiteiten"
							name="tags"
							placeholder="brood, krentenbollen, saucijzenbroodjes"
						/>
						<p className="-mt-3 text-xs text-gray-500">Gebruik komma's om termen te scheiden.</p>
					</div>
				</fieldset>

				{/* Honeypot */}
				<div className="hidden" aria-hidden="true">
					<input type="text" name="website_url" tabIndex={-1} autoComplete="off" />
				</div>

				{/* Toestemming (AVG art. 7 lid 1) */}
				<div className="border-t border-gray-200 pt-6">
					<label
						htmlFor="consent"
						className={`flex items-start gap-3 text-sm ${errors.consent ? "text-red-700" : "text-gray-700"}`}
					>
						<input
							id="consent"
							name="consent"
							type="checkbox"
							required
							className="mt-0.5 h-4 w-4 flex-shrink-0 rounded border-gray-300 text-gray-900 focus:ring-gray-400"
						/>
						<span>
							Ik ga akkoord met het{" "}
							<a
								href="/privacy"
								target="_blank"
								rel="noopener noreferrer"
								className="underline underline-offset-2 hover:text-gray-900"
							>
								privacybeleid
							</a>{" "}
							en de{" "}
							<a
								href="/voorwaarden"
								target="_blank"
								rel="noopener noreferrer"
								className="underline underline-offset-2 hover:text-gray-900"
							>
								gebruiksvoorwaarden
							</a>
							, en bevestig dat ik bevoegd ben om dit bedrijf aan te melden.{" "}
							<span className="text-red-500">*</span>
						</span>
					</label>
					{errors.consent && <p className="mt-2 text-xs text-red-600">{errors.consent}</p>}
				</div>

				{/* Submit */}
				<div className="border-t border-gray-200 pt-6">
					<p className="mb-4 text-xs text-gray-500">
						Na het invullen worden je gegevens gecontroleerd voordat ze zichtbaar worden. Dit kan
						enkele werkdagen duren.
					</p>
					<button
						type="submit"
						disabled={status === "submitting"}
						className="w-full rounded-lg bg-[#0C7ABF] px-6 py-3 text-sm font-medium text-white hover:bg-[#0A6BA8] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
					>
						{status === "submitting" ? "Bezig met versturen..." : "Bedrijf aanmelden"}
					</button>
				</div>
			</form>
		</>
	);
}

function Field({
	label,
	name,
	type = "text",
	required,
	error,
	placeholder,
	inputMode,
	autoComplete,
}: {
	label: string;
	name: string;
	type?: string;
	required?: boolean;
	error?: string;
	placeholder?: string;
	inputMode?: "text" | "numeric" | "tel" | "email" | "url";
	autoComplete?: string;
}) {
	const AUTOCOMPLETE: Record<string, string> = {
		name: "organization",
		contactPerson: "name",
		email: "email",
		phone: "tel",
		website: "url",
		street: "street-address",
		postalCode: "postal-code",
		city: "address-level2",
	};
	const INPUTMODE: Record<string, "numeric" | "tel" | "email" | "url"> = {
		kvk: "numeric",
		email: "email",
		phone: "tel",
		website: "url",
	};
	return (
		<div>
			<label htmlFor={name} className="block text-sm font-medium text-gray-700">
				{label} {required && <span className="text-red-500">*</span>}
			</label>
			<input
				id={name}
				name={name}
				type={type}
				required={required}
				autoComplete={autoComplete ?? AUTOCOMPLETE[name]}
				inputMode={inputMode ?? INPUTMODE[name]}
				className={`mt-1 block w-full rounded-lg border ${error ? "border-red-300" : "border-gray-200"} px-3 py-2 text-sm text-gray-900 placeholder-gray-400 focus:border-gray-400 focus:outline-none focus:ring-1 focus:ring-gray-400`}
				placeholder={placeholder}
			/>
			{error && <p className="mt-1 text-xs text-red-600">{error}</p>}
		</div>
	);
}
