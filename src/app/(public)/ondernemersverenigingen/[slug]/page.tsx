import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { claims } from "@/lib/db/schema";
import {
	getAssociationBySlug,
	getAssociationMembers,
	getAssociationUpcomingEvents,
} from "@/lib/verenigingen/queries";
import { SECTION_LABELS } from "@/lib/verenigingen/types";
import { and, eq } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

interface PageProps {
	params: Promise<{ slug: string }>;
}

const dateFmt = new Intl.DateTimeFormat("nl-NL", {
	weekday: "short",
	day: "numeric",
	month: "long",
});
const timeFmt = new Intl.DateTimeFormat("nl-NL", { hour: "2-digit", minute: "2-digit" });

const EVENT_TYPE_LABELS: Record<string, string> = {
	netwerkborrel: "Netwerkborrel",
	workshop: "Workshop",
	lezing: "Lezing",
	markt: "Markt",
	overig: "Activiteit",
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const association = getAssociationBySlug(slug);
	if (!association || association.status !== "active") {
		notFound();
	}

	const sectionLabel = SECTION_LABELS[association.section] ?? "Ondernemersvereniging";
	const title = `${association.name} — ${sectionLabel} in ${association.location}`;
	const description =
		association.description.length > 155
			? `${association.description.slice(0, 152)}…`
			: association.description;

	return {
		title: { absolute: `${title} | Ondernemen in de Kempen` },
		description,
		alternates: { canonical: `/ondernemersverenigingen/${slug}` },
		openGraph: {
			title,
			description,
			type: "website",
			locale: "nl_NL",
			url: `${SITE_URL}/ondernemersverenigingen/${slug}`,
			siteName: "Ondernemen in de Kempen",
			...(association.logoUrl
				? {
						images: [
							{
								url: association.logoUrl.startsWith("http")
									? association.logoUrl
									: `${SITE_URL}${association.logoUrl}`,
								alt: association.name,
							},
						],
					}
				: {}),
		},
	};
}

export default async function VerenigingDetailPage({ params }: PageProps) {
	const { slug } = await params;
	const association = getAssociationBySlug(slug);
	if (!association || association.status !== "active") {
		notFound();
	}

	await trackPageView(`/ondernemersverenigingen/${slug}`);

	const events = getAssociationUpcomingEvents(association.id);
	// Claim-status: alleen de "in beheer nemen"-CTA tonen als de vereniging nog niet
	// door een goedgekeurde claim is overgenomen.
	const approvedClaim = db
		.select({ id: claims.id })
		.from(claims)
		.where(
			and(
				eq(claims.entityType, "association"),
				eq(claims.entityId, association.id),
				eq(claims.status, "approved"),
			),
		)
		.get();
	const isClaimed = !!approvedClaim;
	const members = getAssociationMembers(association.id);
	const sectionLabel = SECTION_LABELS[association.section] ?? "Ondernemersvereniging";

	// JSON-LD: Organization + breadcrumb. SITE_URL is absoluut.
	const jsonLd = {
		"@context": "https://schema.org",
		"@type": "Organization",
		name: association.name,
		description: association.description,
		url: `${SITE_URL}/ondernemersverenigingen/${slug}`,
		...(association.url ? { sameAs: association.url } : {}),
		...(association.logoUrl
			? {
					logo: association.logoUrl.startsWith("http")
						? association.logoUrl
						: `${SITE_URL}${association.logoUrl}`,
				}
			: {}),
		areaServed: association.location,
		...(association.contactPhone ? { telephone: association.contactPhone } : {}),
	};
	const breadcrumbLd = {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: [
			{
				"@type": "ListItem",
				position: 1,
				name: "Ondernemersverenigingen",
				item: `${SITE_URL}/ondernemersverenigingen`,
			},
			{
				"@type": "ListItem",
				position: 2,
				name: association.name,
				item: `${SITE_URL}/ondernemersverenigingen/${slug}`,
			},
		],
	};

	// JSON-LD: Event-schema voor de aankomende activiteiten (rich results + LLM-citatie).
	const eventsLd =
		events.length > 0
			? {
					"@context": "https://schema.org",
					"@graph": events.map((event) => ({
						"@type": "Event",
						name: event.title,
						startDate: event.startDate.toISOString(),
						url: `${SITE_URL}/evenementen/${event.slug}`,
						eventStatus: "https://schema.org/EventScheduled",
						eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
						...(event.location ? { location: { "@type": "Place", name: event.location } } : {}),
						organizer: {
							"@type": "Organization",
							name: association.name,
							url: `${SITE_URL}/ondernemersverenigingen/${slug}`,
						},
					})),
				}
			: null;

	return (
		<div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
			/>

			{eventsLd && (
				<script
					type="application/ld+json"
					dangerouslySetInnerHTML={{ __html: JSON.stringify(eventsLd) }}
				/>
			)}

			{/* Breadcrumb */}
			<nav className="mb-6 text-sm text-gray-500">
				<Link href="/ondernemersverenigingen" className="hover:text-gray-900">
					Ondernemersverenigingen
				</Link>
				<span className="mx-2">/</span>
				<span className="text-gray-700">{association.name}</span>
			</nav>

			{/* Hero */}
			<header className="flex flex-col gap-4 sm:flex-row sm:items-start">
				{association.logoUrl && (
					<div className="flex h-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-gray-200 bg-white px-3 sm:h-28">
						<Image
							src={association.logoUrl}
							alt={`Logo ${association.name}`}
							width={240}
							height={112}
							className="max-h-16 w-auto max-w-[220px] object-contain sm:max-h-20"
						/>
					</div>
				)}
				<div className="min-w-0">
					<span className="inline-block rounded-full bg-[#E0F2FE] px-2.5 py-0.5 text-xs font-semibold text-[#0A6BA8]">
						{sectionLabel}
					</span>
					<h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900">
						{association.name}
					</h1>
					<div className="mt-1 flex items-center gap-1 text-sm text-gray-500">
						<svg
							aria-hidden="true"
							className="h-4 w-4"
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
						<span>{association.location}</span>
					</div>
				</div>
			</header>

			{/* Beschrijving */}
			<section className="mt-6">
				<p className="max-w-3xl text-gray-700 leading-relaxed">{association.description}</p>
			</section>

			{/* Claim-CTA voor besturen — alleen als de vereniging nog niet geclaimd is */}
			{!isClaimed && (
				<section className="mt-6 rounded-xl border border-[#0C7ABF]/20 bg-white p-5">
					<h2 className="text-base font-semibold text-gray-900">Bestuur je {association.name}?</h2>
					<p className="mt-1 max-w-2xl text-sm text-gray-600">
						Neem deze pagina gratis in beheer: werk de gegevens bij, plaats nieuws en zet je agenda
						op de kaart. Het kost niets.
					</p>
					<Link
						href={`/profiel-claimen?vereniging=${slug}`}
						className="mt-3 inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A6BA8]"
					>
						Vereniging in beheer nemen
					</Link>
				</section>
			)}

			{/* Word lid CTA */}
			<section className="mt-8 rounded-xl border border-[#0C7ABF]/20 bg-[#FDF8F3] p-6">
				<h2 className="text-lg font-semibold text-gray-900">
					Ondernemer in {association.location}? Word lid van {association.name}
				</h2>
				<p className="mt-2 max-w-2xl text-sm text-gray-600">
					{association.name} verbindt ondernemers in de Kempen. Meld je aan en breid je netwerk uit.
				</p>
				<div className="mt-4 flex flex-wrap items-center gap-3">
					{association.url && (
						<a
							href={association.url}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A6BA8]"
						>
							Word lid via {association.name}
							<svg
								aria-hidden="true"
								className="h-4 w-4"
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
					{association.contactPhone && (
						<a
							href={`tel:${association.contactPhone.replace(/\s/g, "")}`}
							className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-5 py-2.5 text-sm font-semibold text-gray-700 transition-colors hover:bg-gray-50"
						>
							{association.contactName ? `Bel ${association.contactName}` : "Bel voor info"}
						</a>
					)}
					{/* Lege-staat: geen website én geen telefoon → val terug op contact via info@ */}
					{!association.url && !association.contactPhone && (
						<a
							href={`mailto:info@ondernemenindekempen.nl?subject=${encodeURIComponent(
								`Interesse in ${association.name}`,
							)}`}
							className="inline-flex items-center gap-2 rounded-lg bg-[#0C7ABF] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#0A6BA8]"
						>
							Interesse? Neem contact op
						</a>
					)}
				</div>
				<p className="mt-4 text-xs text-gray-500">
					Al lid?{" "}
					<Link href="/profiel-claimen" className="font-medium text-[#0A6BA8] hover:underline">
						Claim je bedrijfsprofiel
					</Link>{" "}
					op Ondernemen in de Kempen en geef aan dat je lid bent — dan verschijn je hier in de
					ledenlijst.
				</p>
			</section>

			{/* Agenda — alleen tonen als er aankomende events zijn */}
			{events.length > 0 && (
				<section className="mt-10">
					<h2 className="text-xl font-semibold text-gray-900">Agenda</h2>
					<p className="mt-1 text-sm text-gray-600">
						Aankomende activiteiten van {association.name}.
					</p>
					<ul className="mt-4 space-y-3">
						{events.map((event) => (
							<li key={event.id}>
								<Link
									href={`/evenementen/${event.slug}`}
									className="flex items-start gap-4 rounded-lg border border-gray-200 bg-white p-4 transition-colors hover:border-[#0C7ABF]/40"
								>
									<div className="flex w-16 shrink-0 flex-col items-center rounded-md bg-[#F5F0EB] py-2 text-center">
										<span className="text-xs font-medium uppercase text-gray-500">
											{new Intl.DateTimeFormat("nl-NL", { month: "short" }).format(event.startDate)}
										</span>
										<span className="text-xl font-bold text-gray-900">
											{event.startDate.getDate()}
										</span>
									</div>
									<div className="min-w-0">
										<p className="font-semibold text-gray-900">{event.title}</p>
										<p className="mt-0.5 text-sm text-gray-500">
											{dateFmt.format(event.startDate)} · {timeFmt.format(event.startDate)}
											{event.location ? ` · ${event.location}` : ""}
										</p>
										<span className="mt-1 inline-block rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">
											{EVENT_TYPE_LABELS[event.eventType ?? "overig"] ?? "Activiteit"}
										</span>
									</div>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			{/* Leden in de gids — alleen tonen als er leden zijn */}
			{members.length > 0 && (
				<section className="mt-10">
					<h2 className="text-xl font-semibold text-gray-900">Leden in de gids</h2>
					<p className="mt-1 text-sm text-gray-600">
						Deze bedrijven hebben aangegeven lid te zijn van {association.name}.
					</p>
					<ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
						{members.map((member) => (
							<li key={member.businessId}>
								<Link
									href={`/bedrijvengids/${member.businessSlug}`}
									className="flex items-center gap-3 rounded-lg border border-gray-200 bg-white p-3 transition-colors hover:border-[#0C7ABF]/40"
								>
									{member.logoUrl ? (
										<Image
											src={member.logoUrl}
											alt={`Logo ${member.businessName}`}
											width={40}
											height={40}
											className="h-10 w-10 shrink-0 rounded object-contain"
										/>
									) : (
										<div className="flex h-10 w-10 shrink-0 items-center justify-center rounded bg-gray-100 text-sm font-semibold text-gray-400">
											{member.businessName.charAt(0)}
										</div>
									)}
									<div className="min-w-0">
										<p className="truncate text-sm font-medium text-gray-900">
											{member.businessName}
										</p>
										{member.status === "self_declared" && (
											<span className="text-xs text-gray-400">niet bevestigd</span>
										)}
									</div>
								</Link>
							</li>
						))}
					</ul>
				</section>
			)}

			{/* Externe website — secundair */}
			{association.url && (
				<div className="mt-10 border-t border-gray-100 pt-6 text-sm text-gray-500">
					Officiële website:{" "}
					<a
						href={association.url}
						target="_blank"
						rel="noopener noreferrer"
						className="font-medium text-[#0A6BA8] hover:underline"
					>
						{association.url.replace(/^https?:\/\//, "").replace(/\/$/, "")}
					</a>
				</div>
			)}
		</div>
	);
}
