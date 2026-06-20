import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { associations } from "@/lib/db/schema";
import {
	getAssociationAgendaStats,
	getUpcomingAssociationEvents,
} from "@/lib/verenigingen/queries";
import { and, eq, like } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

const eventDateFmt = new Intl.DateTimeFormat("nl-NL", {
	weekday: "short",
	day: "numeric",
	month: "short",
});

const description =
	"Overzicht van ondernemersverenigingen, business clubs en netwerken in de Kempen. Vind de juiste netwerkorganisatie voor jouw bedrijf.";

export const metadata: Metadata = {
	title: "Ondernemersverenigingen in de Kempen",
	description,
	alternates: { canonical: "/ondernemersverenigingen" },
	openGraph: {
		title: "Ondernemersverenigingen in de Kempen",
		description,
		url: `${SITE_URL}/ondernemersverenigingen`,
		type: "website",
		siteName: "Ondernemen in de Kempen",
		locale: "nl_NL",
		images: [
			{
				url: `${SITE_URL}/uploads/pages/verenigingen-hero.webp`,
				width: 1344,
				height: 768,
				alt: "Ondernemersverenigingen in de Kempen",
			},
		],
	},
	twitter: {
		card: "summary_large_image",
		title: "Ondernemersverenigingen in de Kempen",
		description,
		images: [`${SITE_URL}/uploads/pages/verenigingen-hero.webp`],
	},
};

const SECTION_META: Record<string, { title: string; description: string }> = {
	koepel: {
		title: "Regionale koepelorganisaties",
		description: "Overkoepelende organisaties voor ondernemers in de Kempen.",
	},
	"lokaal-nl": {
		title: "Lokale ondernemersverenigingen (Nederlandse Kempen)",
		description: "Ondernemersverenigingen per gemeente in de Noord-Brabantse Kempen.",
	},
	"lokaal-be": {
		title: "Ondernemersverenigingen (Belgische Kempen)",
		description: "Ondernemersorganisaties in de Belgische Kempen.",
	},
	bni: {
		title: "BNI (Business Network International)",
		description:
			"BNI chapters in de Kempen. Wekelijkse netwerkbijeenkomsten gericht op het uitwisselen van zakelijke referenties.",
	},
	jong: {
		title: "Jonge ondernemers",
		description: "Netwerken specifiek voor jonge en startende ondernemers.",
	},
	vrouwen: {
		title: "Vrouwennetwerken",
		description: "Netwerken voor vrouwelijke ondernemers in de Kempen.",
	},
	service: {
		title: "Serviceclubs",
		description: "Rotary, Lions en Ronde Tafel clubs met een sterke ondernemerscomponent.",
	},
	regionaal: {
		title: "Regionale business clubs en netwerken",
		description: "Bredere netwerken actief in de Kempen en omgeving.",
	},
	toerisme: {
		title: "Toerisme en recreatie",
		description:
			"VVV-kantoren, toerismeorganisaties en recreatieve samenwerkingsverbanden in de Kempen.",
	},
	winkeliers: {
		title: "Winkeliersverenigingen en centrummanagement",
		description:
			"Lokale winkeliersverenigingen en centrummanagement-organisaties die het winkelgebied versterken.",
	},
};

const SECTION_ORDER = [
	"koepel",
	"lokaal-nl",
	"lokaal-be",
	"bni",
	"jong",
	"vrouwen",
	"service",
	"regionaal",
	"toerisme",
	"winkeliers",
];

function slugify(text: string): string {
	return text
		.toLowerCase()
		.replace(/[^a-z0-9]+/g, "-")
		.replace(/(^-|-$)+/g, "");
}

export default async function OndernemersverenigingenPage() {
	await trackPageView("/ondernemersverenigingen");
	const allAssociations = db
		.select()
		.from(associations)
		.where(eq(associations.status, "active"))
		.all();

	// Fetch Metal Business Club chapters for the highlight section
	const metalBcChapters = db
		.select()
		.from(associations)
		.where(and(like(associations.name, "%Metal Business Club%"), eq(associations.status, "active")))
		.all();
	const metalBcTurnhout = metalBcChapters.find((a) => a.location === "Turnhout");
	const metalBcEindhoven = metalBcChapters.find((a) => a.location === "Eindhoven");

	// Group by section
	const grouped = new Map<
		string,
		Array<{
			slug: string;
			name: string;
			url: string | null;
			description: string;
			location: string;
			logoUrl: string | null;
		}>
	>();
	for (const a of allAssociations) {
		const list = grouped.get(a.section) ?? [];
		list.push({
			slug: a.slug,
			name: a.name,
			url: a.url,
			description: a.description,
			location: a.location,
			logoUrl: a.logoUrl,
		});
		grouped.set(a.section, list);
	}

	const sections = SECTION_ORDER.filter((key) => grouped.has(key)).map((key) => ({
		key,
		...SECTION_META[key],
		organizations: grouped.get(key) ?? [],
	}));

	const totalOrgs = allAssociations.length;
	const agendaStats = getAssociationAgendaStats();
	const upcomingEvents = getUpcomingAssociationEvents(5);

	// JSON-LD: CollectionPage met ItemList van alle verenigingen + breadcrumb.
	// Maakt de gids-structuur expliciet voor Google/LLM's (detail had al JSON-LD).
	const collectionLd = {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		name: "Ondernemersverenigingen in de Kempen",
		description,
		url: `${SITE_URL}/ondernemersverenigingen`,
		mainEntity: {
			"@type": "ItemList",
			numberOfItems: totalOrgs,
			itemListElement: allAssociations.map((a, i) => ({
				"@type": "ListItem",
				position: i + 1,
				name: a.name,
				url: `${SITE_URL}/ondernemersverenigingen/${a.slug}`,
			})),
		},
	};
	const breadcrumbLd = {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: [
			{ "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
			{
				"@type": "ListItem",
				position: 2,
				name: "Ondernemersverenigingen",
				item: `${SITE_URL}/ondernemersverenigingen`,
			},
		],
	};

	return (
		<div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(collectionLd) }}
			/>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
			/>
			<div className="mb-8">
				<h1 className="text-3xl font-bold tracking-tight text-gray-900">
					Ondernemersverenigingen in de Kempen
				</h1>
				<p className="mt-2 max-w-3xl text-gray-600">
					Overzicht van ondernemersverenigingen, business clubs en netwerken in de Kempen — zowel in
					Noord-Brabant als de Belgische Kempen.
				</p>
				<div className="mt-6 overflow-hidden rounded-lg">
					<Image
						src="/uploads/pages/verenigingen-hero.webp"
						alt="Ondernemers netwerken in een warme Brabantse sfeer"
						width={1344}
						height={768}
						className="h-auto w-full"
						sizes="(max-width: 1280px) 100vw, 1280px"
						priority
					/>
				</div>
			</div>

			{/* Quick stats — betekenisvol voor besturen: omvang + levende agenda + regio */}
			<div className="mb-12 grid grid-cols-2 gap-4 sm:grid-cols-4">
				{[
					{ label: "Verenigingen", value: String(totalOrgs) },
					{ label: "Met live agenda", value: String(agendaStats.associationsWithEvents) },
					{ label: "Activiteiten gepland", value: String(agendaStats.totalUpcomingEvents) },
					{ label: "Regio", value: "NL + BE Kempen" },
				].map((stat) => (
					<div
						key={stat.label}
						className="rounded-lg border border-gray-200 bg-white p-4 text-center"
					>
						<p className="text-2xl font-bold text-gray-900">{stat.value}</p>
						<p className="mt-0.5 text-xs text-gray-500">{stat.label}</p>
					</div>
				))}
			</div>

			{/* Binnenkort in de regio — bewijs van de beloofde agenda-bereik-winst */}
			{upcomingEvents.length > 0 && (
				<section className="mb-12 rounded-xl border border-[#0C7ABF]/20 bg-[#FDF8F3] p-6">
					<div className="flex items-baseline justify-between gap-3">
						<h2 className="text-lg font-semibold text-gray-900">Binnenkort in de regio</h2>
						<Link
							href="/evenementen"
							className="shrink-0 text-xs font-semibold text-[#0A6BA8] hover:underline"
						>
							Alle activiteiten &rarr;
						</Link>
					</div>
					<p className="mt-1 text-sm text-gray-600">
						Aankomende activiteiten van ondernemersverenigingen in de Kempen.
					</p>
					<ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{upcomingEvents.map((event) => (
							<li key={event.id}>
								<Link
									href={`/evenementen/${event.slug}`}
									className="flex items-start gap-3 rounded-lg border border-gray-200 bg-white p-3 transition-colors hover:border-[#0C7ABF]/40"
								>
									<div className="flex w-12 shrink-0 flex-col items-center rounded-md bg-[#F5F0EB] py-1.5 text-center">
										<span className="text-[10px] font-medium uppercase text-gray-500">
											{new Intl.DateTimeFormat("nl-NL", { month: "short" }).format(event.startDate)}
										</span>
										<span className="text-lg font-bold leading-none text-gray-900">
											{event.startDate.getDate()}
										</span>
									</div>
									<div className="min-w-0">
										<p className="truncate text-sm font-semibold text-gray-900">{event.title}</p>
										<p className="mt-0.5 truncate text-xs text-gray-500">
											{eventDateFmt.format(event.startDate)} &middot; {event.associationName}
										</p>
									</div>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			{/* Table of contents */}
			<nav className="mb-12 rounded-lg border border-gray-200 bg-gray-50 p-6">
				<h2 className="text-sm font-semibold text-gray-900">Inhoud</h2>
				<ul className="mt-3 grid gap-1.5 sm:grid-cols-2">
					{sections.map((section) => (
						<li key={section.key}>
							<a
								href={`#${slugify(section.title)}`}
								className="text-sm text-gray-600 hover:text-gray-900"
							>
								{section.title}
								<span className="ml-1 text-xs text-gray-400">({section.organizations.length})</span>
							</a>
						</li>
					))}
				</ul>
			</nav>

			{/* Sections */}
			<div className="space-y-16">
				{sections.map((section) => (
					<section key={section.key} id={slugify(section.title)}>
						<h2 className="text-xl font-semibold text-gray-900">{section.title}</h2>
						<p className="mt-1 text-sm text-gray-600">{section.description}</p>
						<div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
							{section.organizations.map((org) => (
								<div key={org.slug} className="rounded-lg border border-gray-200 bg-white p-5">
									{org.logoUrl ? (
										<div className="mb-3 flex h-10 items-center">
											<Image
												src={org.logoUrl}
												alt={`Logo ${org.name}`}
												width={160}
												height={40}
												className="max-h-10 w-auto max-w-[160px] object-contain"
											/>
										</div>
									) : null}
									<h3 className="text-sm font-semibold text-gray-900">
										<Link
											href={`/ondernemersverenigingen/${org.slug}`}
											className="hover:text-[#0A6BA8]"
										>
											{org.name}
										</Link>
									</h3>
									<div className="mt-1 flex items-center gap-1 text-xs text-gray-500">
										<svg
											aria-hidden="true"
											className="h-3.5 w-3.5"
											fill="none"
											viewBox="0 0 24 24"
											strokeWidth={1.5}
											stroke="currentColor"
										>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z"
											/>
											<path
												strokeLinecap="round"
												strokeLinejoin="round"
												d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z"
											/>
										</svg>
										<span>{org.location}</span>
									</div>
									<p className="mt-2 text-sm text-gray-600">{org.description}</p>
									<div className="mt-3 flex items-center gap-4">
										<Link
											href={`/ondernemersverenigingen/${org.slug}`}
											className="inline-flex items-center gap-1 text-xs font-semibold text-[#0A6BA8] hover:underline"
										>
											Agenda &amp; info
											<svg
												aria-hidden="true"
												className="h-3 w-3"
												fill="none"
												viewBox="0 0 24 24"
												strokeWidth={2}
												stroke="currentColor"
											>
												<path
													strokeLinecap="round"
													strokeLinejoin="round"
													d="M8.25 4.5l7.5 7.5-7.5 7.5"
												/>
											</svg>
										</Link>
										{org.url && (
											<a
												href={org.url}
												target="_blank"
												rel="noopener noreferrer"
												className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600"
											>
												Website
												<svg
													aria-hidden="true"
													className="h-3 w-3"
													fill="none"
													viewBox="0 0 24 24"
													strokeWidth={2}
													stroke="currentColor"
												>
													<path
														strokeLinecap="round"
														strokeLinejoin="round"
														d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
													/>
												</svg>
											</a>
										)}
									</div>
								</div>
							))}
						</div>
					</section>
				))}
			</div>

			{/* Voor verenigingsbesturen — bereik + ledenwerving + waarom-gratis-geruststelling */}
			<section className="mt-16 rounded-xl border border-[#0C7ABF]/20 bg-[#FDF8F3] p-8">
				<h2 className="text-lg font-semibold text-gray-900">Voor verenigingsbesturen</h2>
				<div className="mt-3 max-w-3xl space-y-3 text-sm text-gray-700">
					<p>
						Staat jullie vereniging hier, en willen jullie er meer mee? Jullie agenda en leden
						krijgen via Ondernemen in de Kempen extra bereik in de hele regio — en lokale
						ondernemers die via Google op &ldquo;bedrijven [gemeente]&rdquo; binnenkomen, vinden zo
						de weg naar jullie vereniging. Het kost niets, en je kunt je leden er gerust naartoe
						sturen.
					</p>
					<p>
						<strong>Waarom dat veilig is:</strong> geen kosten, geen kleine lettertjes, en gegevens
						worden nooit verkocht. Ik bouw dit platform volledig zelf en zoek er geen klanten mee —
						wat ik eruit haal zijn reputatie en relaties, en die verdien je alleen door zorgvuldig
						met mensen om te gaan.{" "}
						<Link
							href="/over-ons#waarom-gratis"
							className="font-medium text-[#0A6BA8] hover:underline"
						>
							Lees waarom dit gratis is
						</Link>
						.
					</p>
					<p>
						Jullie vereniging zelf beheren? Open jullie verenigingspagina en klik op{" "}
						<strong>&ldquo;Vereniging in beheer nemen&rdquo;</strong> — je maakt gratis een account
						aan en kunt daarna de gegevens, het nieuws en de agenda zelf bijwerken. Liever per mail
						of hulp nodig? Stuur een bericht naar{" "}
						<a
							href="mailto:info@ondernemenindekempen.nl"
							className="font-medium text-[#0A6BA8] hover:underline"
						>
							info@ondernemenindekempen.nl
						</a>
						.
					</p>
				</div>
			</section>

			{/* Metal Business Club — eigen initiatief, ingetogen en onderscheidend onderaan */}
			{metalBcChapters.length > 0 && (
				<section className="mt-8 overflow-hidden rounded-xl border border-gray-200 bg-white">
					<div className="flex flex-col gap-4 border-l-4 border-amber-500 p-6 sm:flex-row sm:items-center sm:justify-between">
						<div className="max-w-2xl">
							<div className="flex flex-wrap items-center gap-2">
								<h2 className="text-base font-semibold text-gray-900">Metal Business Club</h2>
								<span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700">
									Eigen initiatief
								</span>
							</div>
							<p className="mt-1.5 text-sm leading-relaxed text-gray-600">
								Internationale businessclub voor ondernemers die van metal, punk en hardcore houden
								— van hovenier tot advocaat, de muziek verbindt. Maandelijkse bijeenkomsten in{" "}
								{[metalBcTurnhout && "Turnhout", metalBcEindhoven && "Eindhoven"]
									.filter(Boolean)
									.join(" en ")}
								.
							</p>
						</div>
						<a
							href="https://metalbc.com"
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex shrink-0 items-center gap-2 self-start rounded-lg border border-amber-500/40 bg-amber-50 px-4 py-2 text-sm font-semibold text-amber-700 transition-colors hover:bg-amber-100 sm:self-center"
						>
							metalbc.com
							<svg
								aria-hidden="true"
								className="h-3.5 w-3.5"
								fill="none"
								viewBox="0 0 24 24"
								strokeWidth={2}
								stroke="currentColor"
							>
								<path
									strokeLinecap="round"
									strokeLinejoin="round"
									d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
								/>
							</svg>
						</a>
					</div>
				</section>
			)}

			{/* CTA */}
			<div className="mt-8 rounded-lg border border-gray-200 bg-gray-50 p-8 text-center">
				<h2 className="text-lg font-semibold text-gray-900">Mist er een vereniging?</h2>
				<p className="mt-2 text-sm text-gray-600">
					Ken je een ondernemersvereniging in de Kempen die hier niet vermeld staat? Laat het ons
					weten via{" "}
					<a
						href="mailto:info@ondernemenindekempen.nl"
						className="text-gray-900 underline underline-offset-4 hover:text-gray-600"
					>
						info@ondernemenindekempen.nl
					</a>{" "}
					en we voegen deze toe.
				</p>
			</div>
		</div>
	);
}
