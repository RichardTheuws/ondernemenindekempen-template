import AdminDeleteButton from "@/components/admin-delete-button";
import BusinessMap from "@/components/business-map";
import { trackPageView } from "@/lib/analytics";
import { SITE_URL } from "@/lib/constants";
import { db } from "@/lib/db";
import { events, associations, businesses, gemeenten as gemeentenTable } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

function truncateDescription(text: string, maxLength = 160): string {
	if (text.length <= maxLength) return text;
	const truncated = text.slice(0, maxLength);
	const lastSpace = truncated.lastIndexOf(" ");
	return `${lastSpace > 0 ? truncated.slice(0, lastSpace) : truncated}\u2026`;
}

interface PageProps {
	params: Promise<{ slug: string }>;
}

const eventTypeLabels: Record<string, string> = {
	netwerkborrel: "Netwerkborrel",
	workshop: "Workshop",
	lezing: "Lezing",
	markt: "Markt",
	overig: "Overig",
};

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
	const { slug } = await params;
	const event = db.select().from(events).where(eq(events.slug, slug)).get();

	if (!event) notFound();

	const description = truncateDescription(event.description);

	return {
		title: event.title,
		description,
		alternates: { canonical: `/evenementen/${slug}` },
		openGraph: {
			title: event.title,
			description,
			type: "article",
			url: `${SITE_URL}/evenementen/${slug}`,
			...(event.imageUrl
				? {
						images: [
							{
								url: event.imageUrl.startsWith("http")
									? event.imageUrl
									: `${SITE_URL}${event.imageUrl}`,
								alt: event.title,
							},
						],
					}
				: {}),
		},
	};
}

interface EntityInfo {
	name: string;
	link: string | null;
	location: string | null;
	address: {
		streetAddress?: string;
		addressLocality?: string;
		postalCode?: string;
		addressCountry: string;
	} | null;
}

function getEntityInfo(entityType: string, entityId: number): EntityInfo {
	if (entityType === "business") {
		const b = db
			.select({
				name: businesses.name,
				slug: businesses.slug,
				street: businesses.street,
				city: businesses.city,
				postalCode: businesses.postalCode,
			})
			.from(businesses)
			.where(eq(businesses.id, entityId))
			.get();
		const address =
			b && (b.street || b.city || b.postalCode)
				? {
						...(b.street ? { streetAddress: b.street } : {}),
						...(b.city ? { addressLocality: b.city } : {}),
						...(b.postalCode ? { postalCode: b.postalCode } : {}),
						addressCountry: "NL",
					}
				: null;
		return {
			name: b?.name ?? "Onbekend bedrijf",
			link: b ? `/bedrijvengids/${b.slug}` : null,
			location: b?.city ?? null,
			address,
		};
	}
	if (entityType === "association") {
		const a = db
			.select({
				name: associations.name,
				slug: associations.slug,
				location: associations.location,
			})
			.from(associations)
			.where(eq(associations.id, entityId))
			.get();
		return {
			name: a?.name ?? "Onbekende vereniging",
			link: a ? `/ondernemersverenigingen#${a.slug}` : null,
			location: a?.location ?? null,
			address: a?.location ? { addressLocality: a.location, addressCountry: "NL" } : null,
		};
	}
	if (entityType === "gemeente") {
		const g = db
			.select({ name: gemeentenTable.name, slug: gemeentenTable.slug })
			.from(gemeentenTable)
			.where(eq(gemeentenTable.id, entityId))
			.get();
		return {
			name: g?.name ?? "Onbekende gemeente",
			link: g ? `/de-kempen/${g.slug}` : null,
			location: g?.name ?? null,
			address: g?.name ? { addressLocality: g.name, addressCountry: "NL" } : null,
		};
	}
	return { name: "Onbekend", link: null, location: null, address: null };
}

function formatDate(date: Date): string {
	return new Date(date).toLocaleDateString("nl-NL", {
		day: "numeric",
		month: "long",
		year: "numeric",
	});
}

function formatIso(date: Date): string {
	return new Date(date).toISOString();
}

export default async function EvenementDetailPage({ params }: PageProps) {
	const { slug } = await params;

	const event = db.select().from(events).where(eq(events.slug, slug)).get();

	if (!event || event.status === "cancelled") notFound();

	await trackPageView(`/evenementen/${slug}`);

	const entity = getEntityInfo(event.entityType, event.entityId);

	// JSON-LD structured data
	const placeName = event.location ?? entity.location;
	const placeAddress = entity.address;
	const eventUrl = `${SITE_URL}/evenementen/${event.slug}`;

	const jsonLd = {
		"@context": "https://schema.org",
		"@graph": [
			{
				"@type": "Event",
				name: event.title,
				description: event.description,
				startDate: formatIso(event.startDate),
				...(event.endDate ? { endDate: formatIso(event.endDate) } : {}),
				eventStatus: "https://schema.org/EventScheduled",
				eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
				...(placeName
					? {
							location: {
								"@type": "Place",
								name: placeName,
								...(placeAddress ? { address: { "@type": "PostalAddress", ...placeAddress } } : {}),
								...(event.lat && event.lng
									? {
											geo: {
												"@type": "GeoCoordinates",
												latitude: event.lat,
												longitude: event.lng,
											},
										}
									: {}),
							},
						}
					: {}),
				organizer: {
					"@type": "Organization",
					name: entity.name,
					...(entity.link ? { url: `${SITE_URL}${entity.link}` } : {}),
				},
				...(event.costType === "free"
					? {
							isAccessibleForFree: true,
							offers: {
								"@type": "Offer",
								price: "0",
								priceCurrency: "EUR",
								availability: "https://schema.org/InStock",
								validFrom: formatIso(event.createdAt),
								url: eventUrl,
							},
						}
					: {}),
				...(event.imageUrl
					? {
							image: event.imageUrl.startsWith("http")
								? event.imageUrl
								: `${SITE_URL}${event.imageUrl}`,
						}
					: {}),
				url: eventUrl,
			},
			{
				"@type": "BreadcrumbList",
				itemListElement: [
					{
						"@type": "ListItem",
						position: 1,
						name: "Home",
						item: SITE_URL,
					},
					{
						"@type": "ListItem",
						position: 2,
						name: "Evenementen",
						item: `${SITE_URL}/evenementen`,
					},
					{
						"@type": "ListItem",
						position: 3,
						name: event.title,
					},
				],
			},
		],
	};

	return (
		<div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 lg:px-8">
			<script
				type="application/ld+json"
				dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
			/>

			{/* Breadcrumbs */}
			<nav aria-label="Breadcrumb" className="mb-6">
				<ol className="flex items-center gap-1.5 text-sm text-gray-400">
					<li>
						<Link href="/" className="hover:text-gray-600">
							Home
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li>
						<Link href="/evenementen" className="hover:text-gray-600">
							Evenementen
						</Link>
					</li>
					<li aria-hidden="true">/</li>
					<li className="truncate text-gray-900">{event.title}</li>
				</ol>
			</nav>

			{event.imageUrl && (
				<div className="mb-8 overflow-hidden rounded-lg">
					<Image
						src={event.imageUrl}
						alt={event.title}
						width={1200}
						height={675}
						className="h-auto w-full"
						sizes="(max-width: 768px) 100vw, 768px"
						priority
					/>
				</div>
			)}

			<article>
				<header className="mb-8">
					<div className="flex flex-wrap items-center gap-2">
						<h1 className="text-3xl font-bold tracking-tight text-gray-900">{event.title}</h1>
						<AdminDeleteButton entityType="event" entityId={event.id} redirectTo="/evenementen" />
						{event.eventType && event.eventType !== "overig" && (
							<span className="rounded bg-gray-100 px-2 py-0.5 text-xs font-medium text-gray-600">
								{eventTypeLabels[event.eventType] ?? event.eventType}
							</span>
						)}
					</div>

					<dl className="mt-4 space-y-2">
						<div className="flex items-center gap-2 text-sm text-gray-600">
							<dt className="sr-only">Datum</dt>
							<dd className="flex items-center gap-1.5">
								<svg
									aria-hidden="true"
									className="h-4 w-4 text-gray-400"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5"
									/>
								</svg>
								{formatDate(event.startDate)}
								{event.endDate && <> tot {formatDate(event.endDate)}</>}
							</dd>
						</div>

						{/* Cost info */}
						{event.costType && event.costType !== "unknown" && (
							<div className="flex items-center gap-2 text-sm text-gray-600">
								<dt className="sr-only">Kosten</dt>
								<dd className="flex items-center gap-1.5">
									<svg
										aria-hidden="true"
										className="h-4 w-4 text-gray-400"
										fill="none"
										viewBox="0 0 24 24"
										strokeWidth={1.5}
										stroke="currentColor"
									>
										<path
											strokeLinecap="round"
											strokeLinejoin="round"
											d="M2.25 18.75a60.07 60.07 0 0115.797 2.101c.727.198 1.453-.342 1.453-1.096V18.75M3.75 4.5v.75A.75.75 0 013 6h-.75m0 0v-.375c0-.621.504-1.125 1.125-1.125H20.25M2.25 6v9m18-10.5v.75c0 .414.336.75.75.75h.75m-1.5-1.5h.375c.621 0 1.125.504 1.125 1.125v9.75c0 .621-.504 1.125-1.125 1.125h-.375m1.5-1.5H21a.75.75 0 00-.75.75v.75m0 0H3.75m0 0h-.375a1.125 1.125 0 01-1.125-1.125V15m1.5 1.5v-.75A.75.75 0 003 15h-.75M15 10.5a3 3 0 11-6 0 3 3 0 016 0zm3 0h.008v.008H18V10.5zm-12 0h.008v.008H6V10.5z"
										/>
									</svg>
									{event.costType === "free" ? (
										<span className="font-medium text-green-700">Gratis</span>
									) : (
										<span>
											Betaald
											{event.costDescription && ` — ${event.costDescription}`}
										</span>
									)}
								</dd>
							</div>
						)}

						{event.location && (
							<div className="flex items-center gap-2 text-sm text-gray-600">
								<dt className="sr-only">Locatie</dt>
								<dd className="flex items-center gap-1.5">
									<svg
										aria-hidden="true"
										className="h-4 w-4 text-gray-400"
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
									{event.location}
								</dd>
							</div>
						)}

						<div className="flex items-center gap-2 text-sm text-gray-600">
							<dt className="sr-only">Organisator</dt>
							<dd className="flex items-center gap-1.5">
								<svg
									aria-hidden="true"
									className="h-4 w-4 text-gray-400"
									fill="none"
									viewBox="0 0 24 24"
									strokeWidth={1.5}
									stroke="currentColor"
								>
									<path
										strokeLinecap="round"
										strokeLinejoin="round"
										d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z"
									/>
								</svg>
								Georganiseerd door{" "}
								{entity.link ? (
									<Link
										href={entity.link}
										className="underline underline-offset-4 hover:text-gray-900"
									>
										{entity.name}
									</Link>
								) : (
									entity.name
								)}
							</dd>
						</div>

						{event.isExternal && event.externalUrl && (
							<div className="flex items-center gap-2 text-sm text-gray-500">
								<dt className="sr-only">Bron</dt>
								<dd>
									Bron:{" "}
									<a
										href={event.externalUrl}
										target="_blank"
										rel="noopener noreferrer"
										className="underline underline-offset-4 hover:text-gray-900"
									>
										Origineel bericht
									</a>
								</dd>
							</div>
						)}
					</dl>
				</header>

				<div className="prose prose-gray max-w-none whitespace-pre-line text-gray-600">
					<p>{event.description}</p>
				</div>

				{event.websiteUrl && (
					<div className="mt-8">
						<a
							href={event.websiteUrl}
							target="_blank"
							rel="noopener noreferrer"
							className="inline-flex items-center gap-1.5 rounded-md bg-gray-900 px-4 py-2 text-sm font-medium text-white hover:bg-gray-800"
						>
							Meer informatie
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
									d="M13.5 6H5.25A2.25 2.25 0 003 8.25v10.5A2.25 2.25 0 005.25 21h10.5A2.25 2.25 0 0018 18.75V10.5m-10.5 6L21 3m0 0h-5.25M21 3v5.25"
								/>
							</svg>
						</a>
					</div>
				)}

				{event.lat && event.lng && (
					<div className="mt-8">
						<h2 className="mb-3 text-lg font-semibold text-gray-900">Locatie</h2>
						<BusinessMap
							markers={[
								{
									lat: event.lat,
									lng: event.lng,
									name: event.title,
									slug: `evenementen/${event.slug}`,
									city: event.location ?? undefined,
								},
							]}
							className="h-64"
						/>
					</div>
				)}
			</article>

			<div className="mt-12 border-t border-gray-200 pt-6">
				<Link
					href="/evenementen"
					className="inline-flex items-center gap-1.5 text-sm font-medium text-gray-600 hover:text-gray-900"
				>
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
							d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18"
						/>
					</svg>
					Terug naar evenementen
				</Link>
			</div>
		</div>
	);
}
