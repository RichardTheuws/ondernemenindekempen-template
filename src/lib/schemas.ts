/**
 * Reusable Schema.org JSON-LD helpers.
 *
 * Goal: keep one canonical Organization (`@id`) referenceable site-wide so that
 * crawlers and LLMs can connect any sub-graph back to the publishing entity.
 * All helpers are pure — no DB, no I/O — so callers can compose freely from
 * Server Components.
 */

import { SITE_URL } from "./constants";

export const ORG_ID = `${SITE_URL}/#organization`;
export const WEBSITE_ID = `${SITE_URL}/#website`;
export const ORG_LOGO_URL = `${SITE_URL}/uploads/pages/og-homepage.webp`;
export const ORG_LOGO_WIDTH = 1200;
export const ORG_LOGO_HEIGHT = 630;
export const ORG_NAME = "Ondernemen in de Kempen";

/**
 * Canonical Person @id for Richard Theuws (founder).
 * Use this in `worksFor`, `founder`, etc. to keep the entity-graph consistent.
 */
export const PERSON_RICHARD_ID = `${SITE_URL}/#richard-theuws`;

type Json = Record<string, unknown> | Json[] | string | number | boolean | null | undefined;

/**
 * Reference the canonical Organization via @id — use this in `publisher`,
 * `provider`, etc. without duplicating the full Organization definition.
 */
export function buildOrganizationRef() {
	return { "@id": ORG_ID };
}

/**
 * Full Organization definition for the publisher, including a logo as
 * ImageObject (Google rich-results requirement).
 */
export function buildOrganizationPublisher() {
	return {
		"@type": "Organization",
		"@id": ORG_ID,
		name: ORG_NAME,
		url: SITE_URL,
		logo: {
			"@type": "ImageObject",
			url: ORG_LOGO_URL,
			width: ORG_LOGO_WIDTH,
			height: ORG_LOGO_HEIGHT,
		},
	};
}

/**
 * BreadcrumbList — items can be `{name, url}`; the last one usually omits
 * `url` (current page). URLs may be absolute or relative; relative ones get
 * SITE_URL prefixed.
 */
export function buildBreadcrumbList(items: { name: string; url?: string }[]) {
	return {
		"@context": "https://schema.org",
		"@type": "BreadcrumbList",
		itemListElement: items.map((item, i) => ({
			"@type": "ListItem",
			position: i + 1,
			name: item.name,
			...(item.url
				? { item: item.url.startsWith("http") ? item.url : `${SITE_URL}${item.url}` }
				: {}),
		})),
	};
}

/**
 * FAQPage — short Q&A blocks embedded on a page. Use only when the visible
 * UI also renders the same Q&A; mismatched schema risks Google's "Spammy
 * Structured Data" flag.
 */
export function buildFAQPage(qa: { q: string; a: string }[]) {
	return {
		"@context": "https://schema.org",
		"@type": "FAQPage",
		mainEntity: qa.map((item) => ({
			"@type": "Question",
			name: item.q,
			acceptedAnswer: { "@type": "Answer", text: item.a },
		})),
	};
}

/**
 * HowTo — step-by-step procedures (e.g. BTW-aangifte, profiel claimen).
 */
export function buildHowTo(opts: {
	name: string;
	description?: string;
	totalTime?: string; // ISO 8601 duration, e.g. "PT15M"
	steps: { name: string; text: string; url?: string }[];
}) {
	return {
		"@context": "https://schema.org",
		"@type": "HowTo",
		name: opts.name,
		...(opts.description ? { description: opts.description } : {}),
		...(opts.totalTime ? { totalTime: opts.totalTime } : {}),
		step: opts.steps.map((step, i) => ({
			"@type": "HowToStep",
			position: i + 1,
			name: step.name,
			text: step.text,
			...(step.url ? { url: step.url } : {}),
		})),
	};
}

/**
 * Build a rich LocalBusiness from a business row + extras. Keeps the verbose
 * conditional logic in one place so pages stay readable.
 */
export function buildLocalBusiness(
	business: {
		id: number;
		slug: string;
		name: string;
		shortDescription?: string | null;
		longDescription?: string | null;
		website?: string | null;
		phone?: string | null;
		logoUrl?: string | null;
		street?: string | null;
		postalCode?: string | null;
		city?: string | null;
		lat?: number | null;
		lng?: number | null;
	},
	opts: {
		addressCountry: string;
		categories?: string[];
		tags?: string[];
	},
) {
	const description = business.longDescription ?? business.shortDescription ?? undefined;
	const websiteUrl = business.website
		? business.website.startsWith("http")
			? business.website
			: `https://${business.website}`
		: undefined;

	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "LocalBusiness",
		"@id": `${SITE_URL}/bedrijvengids/${business.slug}`,
		name: business.name,
		description,
		url: websiteUrl ?? `${SITE_URL}/bedrijvengids/${business.slug}`,
		telephone: business.phone ?? undefined,
		image: business.logoUrl ?? undefined,
	};

	if (websiteUrl) schema.sameAs = [websiteUrl];
	if (opts.tags && opts.tags.length > 0) schema.knowsAbout = opts.tags;
	if (opts.categories && opts.categories.length > 0) schema.category = opts.categories;

	if (business.street || business.postalCode || business.city) {
		schema.address = {
			"@type": "PostalAddress",
			streetAddress: business.street ?? undefined,
			postalCode: business.postalCode ?? undefined,
			addressLocality: business.city ?? undefined,
			addressCountry: opts.addressCountry,
		};
	}

	if (business.lat && business.lng) {
		schema.geo = {
			"@type": "GeoCoordinates",
			latitude: business.lat,
			longitude: business.lng,
		};
	}

	const areaServed: Record<string, unknown>[] = [];
	if (business.city) {
		areaServed.push({ "@type": "AdministrativeArea", name: business.city });
	}
	areaServed.push({ "@type": "AdministrativeArea", name: "De Kempen" });
	schema.areaServed = areaServed;

	return schema;
}

/**
 * Map a set of OIDK category slugs to a more specific Schema.org business type.
 * The first matching mapping wins; defaults to `LocalBusiness` for ambiguous or
 * unrecognised categories. Per research §4 (LocalBusiness schema-uitbreiding),
 * specific subtypes give Google extra context for category-aware rich results.
 *
 * NOTE: We use parent-category slugs (top-level OIDK taxonomy) as the matching
 * key, and look for substring hits so subcategory slugs that contain a parent
 * keyword still map correctly (e.g. "horeca-restaurants").
 */
export function mapBusinessTypeFromCategories(categorySlugs: string[]): string {
	const haystack = categorySlugs.map((s) => s.toLowerCase()).join(" ");
	if (!haystack) return "LocalBusiness";
	if (haystack.includes("horeca")) return "Restaurant";
	if (haystack.includes("kinderopvang")) return "ChildCare";
	if (haystack.includes("zorg")) return "MedicalBusiness";
	if (haystack.includes("detailhandel") || haystack.includes("groothandel")) return "Store";
	if (haystack.includes("zakelijke") || haystack.includes("particulier-onderwijs")) {
		return "ProfessionalService";
	}
	return "LocalBusiness";
}

/**
 * Build a richer LocalBusiness JSON-LD with optional `@type` override, image
 * array, opening hours, price range and area served. All optional fields are
 * omitted when not provided so the resulting graph stays lean.
 *
 * Anti-spam guard: never emits `aggregateRating` — only add reviews when we
 * have real review data (research §4 explicit anti-pattern).
 */
export function buildLocalBusinessRich(
	business: {
		id: number;
		slug: string;
		name: string;
		shortDescription?: string | null;
		longDescription?: string | null;
		website?: string | null;
		phone?: string | null;
		email?: string | null;
		contactPerson?: string | null;
		kvk?: string | null;
		// BE-tegenhanger van kvk (Kruispuntbank van Ondernemingen).
		kboNumber?: string | null;
		logoUrl?: string | null;
		imageUrls?: string[] | null;
		street?: string | null;
		postalCode?: string | null;
		city?: string | null;
		lat?: number | null;
		lng?: number | null;
	},
	opts: {
		addressCountry: string;
		categories?: string[];
		categorySlugs?: string[];
		tags?: string[];
		openingHours?: string[]; // e.g. ["Mo-Fr 09:00-17:00", "Sa 10:00-14:00"]
		priceRange?: string; // e.g. "€€"
	},
) {
	const description = business.longDescription ?? business.shortDescription ?? undefined;
	const websiteUrl = business.website
		? business.website.startsWith("http")
			? business.website
			: `https://${business.website}`
		: undefined;

	const businessType = mapBusinessTypeFromCategories(opts.categorySlugs ?? []);

	// Build image list: logo first, then any additional uploaded images.
	const allImages: string[] = [];
	if (business.logoUrl) allImages.push(toAbsoluteUrl(business.logoUrl));
	if (business.imageUrls && Array.isArray(business.imageUrls)) {
		for (const u of business.imageUrls) {
			if (u && !allImages.includes(toAbsoluteUrl(u))) allImages.push(toAbsoluteUrl(u));
		}
	}

	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": businessType,
		"@id": `${SITE_URL}/bedrijvengids/${business.slug}`,
		name: business.name,
		url: websiteUrl ?? `${SITE_URL}/bedrijvengids/${business.slug}`,
	};

	if (description) schema.description = description;
	if (business.phone) schema.telephone = business.phone;
	if (business.email) schema.email = business.email;
	if (allImages.length === 1) schema.image = allImages[0];
	if (allImages.length > 1) schema.image = allImages;

	if (websiteUrl) schema.sameAs = [websiteUrl];
	if (opts.tags && opts.tags.length > 0) schema.knowsAbout = opts.tags;
	if (opts.categories && opts.categories.length > 0) schema.category = opts.categories;

	// KvK (NL) / KBO (BE) als formeel `identifier` — geeft Google + LLMs een
	// stabiele zakelijke entity-key die over websites heen matcht (research §4).
	const identifiers: Record<string, unknown>[] = [];
	if (business.kvk) {
		identifiers.push({
			"@type": "PropertyValue",
			propertyID: "KvK",
			value: business.kvk,
		});
	}
	if (business.kboNumber) {
		identifiers.push({
			"@type": "PropertyValue",
			propertyID: "KBO",
			value: business.kboNumber,
		});
	}
	if (identifiers.length === 1) schema.identifier = identifiers[0];
	if (identifiers.length > 1) schema.identifier = identifiers;

	// ContactPoint — alleen toevoegen als minstens één contact-kanaal bestaat.
	// `contactType: "customer service"` is Google's gebruikelijke waarde voor
	// algemene zakelijke contacten (geen sales/support split — bedrijven hebben
	// meestal één algemeen kanaal).
	if (business.phone || business.email || business.contactPerson) {
		const contactPoint: Record<string, unknown> = {
			"@type": "ContactPoint",
			contactType: "customer service",
			availableLanguage: ["Dutch"],
		};
		if (business.phone) contactPoint.telephone = business.phone;
		if (business.email) contactPoint.email = business.email;
		if (business.contactPerson) contactPoint.name = business.contactPerson;
		schema.contactPoint = contactPoint;
	}

	if (business.street || business.postalCode || business.city) {
		const address: Record<string, unknown> = {
			"@type": "PostalAddress",
			addressCountry: opts.addressCountry,
		};
		if (business.street) address.streetAddress = business.street;
		if (business.postalCode) address.postalCode = business.postalCode;
		if (business.city) address.addressLocality = business.city;
		schema.address = address;
	}

	if (business.lat && business.lng) {
		schema.geo = {
			"@type": "GeoCoordinates",
			latitude: business.lat,
			longitude: business.lng,
		};
	}

	if (opts.openingHours && opts.openingHours.length > 0) {
		schema.openingHours = opts.openingHours;
	}
	if (opts.priceRange) schema.priceRange = opts.priceRange;

	const areaServed: Record<string, unknown>[] = [];
	if (business.city) {
		areaServed.push({ "@type": "AdministrativeArea", name: business.city });
	}
	areaServed.push({ "@type": "Place", name: "De Kempen, Noord-Brabant" });
	schema.areaServed = areaServed;

	return schema;
}

function toAbsoluteUrl(u: string): string {
	if (u.startsWith("http://") || u.startsWith("https://")) return u;
	if (u.startsWith("/")) return `${SITE_URL}${u}`;
	return `${SITE_URL}/${u}`;
}

/**
 * Capitalize first letter — for label-display in SERP-snippets.
 */
function capitalizeFirst(s: string): string {
	if (!s) return s;
	return s.charAt(0).toUpperCase() + s.slice(1);
}

/**
 * Decide whether a candidate tag/category name is a clean *functional branche*
 * label that we can safely place in a meta-title ("Kapper", "Stukadoor",
 * "Tandarts"), versus product/brand/free-text noise that produces nonsense
 * titles ("L oreal", "annleg netwerken", "#GratisEbooks", '"hotel').
 *
 * Context (KANS 4-fix 2026-06-07): our `tags` are gecureerde free-text and
 * ~85% are used by a single business — frequency cannot separate brands from
 * branche-labels. Instead we reject on *shape*: a usable label is a short,
 * 1-2-word common-noun without digits, hashtags, quotes or garbled casing.
 * Anything failing the shape-test gets skipped so the caller can fall through
 * to the next candidate (next tag → category → null).
 */
function isFunctionalLabel(name: string | null | undefined): boolean {
	if (!name) return false;
	const trimmed = name.trim();
	// Too short to be meaningful, or too long to be a label (descriptions/sentences).
	if (trimmed.length < 3 || trimmed.length > 30) return false;
	// Reject hashtags, quotes, slashes, parens, ampersands and stray punctuation
	// that mark free-text fragments rather than a clean noun.
	if (/[#"'/()&]/.test(trimmed)) return false;
	// Reject digits — version/model/product fragments ("3D CAD", "50-plus").
	if (/\d/.test(trimmed)) return false;
	// Reject leading punctuation (garbled imports like ". Banden").
	if (/^[^\p{L}]/u.test(trimmed)) return false;
	// Must start with a letter and contain only letters, spaces, or hyphens.
	if (!/^[\p{L}][\p{L} -]*$/u.test(trimmed)) return false;
	const words = trimmed.split(/\s+/);
	// A functional label is 1-2 words; 3+ words is a description/phrase.
	if (words.length > 2) return false;
	// Reject garbled brand-casing like "L oreal": a single-letter first word
	// glued to a second word is almost always a mangled brand import.
	if (words.length === 2 && words[0].length === 1) return false;
	return true;
}

/**
 * Choose the primaryLabel for a bedrijf meta-title/description.
 *
 * Tags-first by design (E2-audit 2026-05-29): our 70 categorieen are
 * NACEBEL/SBI-koepels that read too generiek ("Detailhandel en ambachten")
 * versus what zoekers typen ("kapper"). But tags are free-text and some are
 * product/brand-noise ("L oreal") that produce nonsense titles. So we pick the
 * first tag that passes the functional-label shape-test, then fall back to the
 * first category, then null.
 *
 * Returns the chosen label lowercased (callers capitalize), or null when
 * nothing usable exists.
 */
export function pickPrimaryLabel(
	tagNames: (string | null | undefined)[],
	categoryNames: (string | null | undefined)[],
): string | null {
	const tag = tagNames.find((t) => isFunctionalLabel(t));
	if (tag) return tag.trim().toLowerCase();
	const category = categoryNames.find((c) => isFunctionalLabel(c));
	if (category) return category.trim().toLowerCase();
	return null;
}

/**
 * Decide whether `primaryLabel` adds useful intent-signal to the title/desc.
 * Skip alleen wanneer het label als héél woord in de naam staat (avoids
 * "Tandarts Smit — Tandarts in Bladel" double-tandarts), maar laat het toe
 * wanneer het label slechts een prefix-substring is ("kapper" in "Kapperzzz"
 * — geen woordgrens, dus Google ziet het label niet expliciet in de naam).
 */
function labelAddsSignal(name: string, label: string | null | undefined): boolean {
	if (!label) return false;
	const l = label.toLowerCase();
	if (l.length < 3) return false;
	const n = name.toLowerCase();
	const escaped = l.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
	const wordBoundary = new RegExp(`\\b${escaped}\\b`);
	if (wordBoundary.test(n)) return false;
	return true;
}

/**
 * Compose an SEO meta-description for a bedrijf-detail page.
 *
 * Pattern with primaryLabel (E2-audit 2026-05-29):
 *   `{Label} in {Plaats}. {short_desc, ≤80c}. Tel. {phone}.`
 * Fallback (no primaryLabel — backward-compatible):
 *   `{short_desc OR name}. Gevestigd in {Plaats}. Tel. {phone}.`
 *
 * Categorie/branche eerst is een sterk Google-relevantie-signaal voor
 * brand-rich snippets. Vandaag begint de meta met `shortDescription` wat
 * de query-classifier zwakker activeert.
 */
export function buildBedrijfMetaDescription(opts: {
	name: string;
	shortDescription?: string | null;
	city?: string | null;
	phone?: string | null;
	primaryLabel?: string | null;
	maxLength?: number;
}): string {
	const max = opts.maxLength ?? 155;
	const parts: string[] = [];

	const useLabel = labelAddsSignal(opts.name, opts.primaryLabel);

	if (useLabel && opts.city) {
		parts.push(`${capitalizeFirst(opts.primaryLabel as string)} in ${opts.city}`);
	} else if (useLabel) {
		parts.push(capitalizeFirst(opts.primaryLabel as string));
	}

	const short = (opts.shortDescription ?? "").trim();
	if (short) {
		parts.push(truncateAtWord(short, 80));
	} else if (parts.length === 0) {
		parts.push(opts.name);
	}

	if (!useLabel && opts.city) parts.push(`Gevestigd in ${opts.city}`);
	if (opts.phone) parts.push(`Tel. ${opts.phone}`);

	const joined = parts.join(". ");
	const withDot = joined.endsWith(".") ? joined : `${joined}.`;
	return truncateAtWord(withDot, max);
}

/**
 * Compose an SEO title for a bedrijf-detail page.
 *
 * Pattern met primaryLabel (E2-audit 2026-05-29):
 *   `{Naam} — {Label} in {Plaats} | Ondernemen in de Kempen`
 * Fallback zonder primaryLabel (backward-compatible):
 *   `{Naam} — {Plaats} | Ondernemen in de Kempen`
 *
 * Toevoegen van branche/categorie tussen naam en plaats geeft Google's
 * brand-snippet-matcher het relevantie-signaal dat vandaag ontbreekt voor
 * brand+plaats queries ("kapperzzz hapert", "schippers bladel").
 */
export function buildBedrijfMetaTitle(opts: {
	name: string;
	city?: string | null;
	primaryLabel?: string | null;
	maxLength?: number;
}): string {
	const max = opts.maxLength ?? 60;
	const suffix = " | Ondernemen in de Kempen";
	const useLabel = labelAddsSignal(opts.name, opts.primaryLabel);
	const labelPart = useLabel ? ` — ${capitalizeFirst(opts.primaryLabel as string)}` : "";
	const cityPart = opts.city ? (useLabel ? ` in ${opts.city}` : ` — ${opts.city}`) : "";

	// Volle vorm — meest informatief
	const full = `${opts.name}${labelPart}${cityPart}${suffix}`;
	if (full.length <= max) return full;

	// Zonder brand-suffix
	const noBrand = `${opts.name}${labelPart}${cityPart}`;
	if (noBrand.length <= max) return noBrand;

	// Zonder label, met brand
	const noLabel = `${opts.name}${opts.city ? ` — ${opts.city}` : ""}${suffix}`;
	if (noLabel.length <= max) return noLabel;

	// Zonder city, met brand
	const noCity = `${opts.name}${suffix}`;
	if (noCity.length <= max) return noCity;

	// Laatste redmiddel: alleen naam, getruncated
	return truncateAtWord(opts.name, max);
}

function truncateAtWord(text: string, max: number): string {
	if (text.length <= max) return text;
	const slice = text.slice(0, max);
	const lastSpace = slice.lastIndexOf(" ");
	if (lastSpace > Math.floor(max * 0.5)) {
		return `${slice.slice(0, lastSpace).replace(/[.,;:!?\s]+$/, "")}…`;
	}
	return `${slice.replace(/[.,;:!?\s]+$/, "")}…`;
}

/**
 * Generic Place / AdministrativeArea helper — used for region pages, gemeente
 * pages and similar geographic entities.
 */
export function buildPlace(opts: {
	name: string;
	description?: string;
	url?: string;
	type?: "Place" | "AdministrativeArea" | "City";
	containedInPlace?: { name: string; type?: "Place" | "AdministrativeArea" | "Country" };
	geo?: { latitude: number; longitude: number };
}) {
	const place: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": opts.type ?? "Place",
		name: opts.name,
	};
	if (opts.description) place.description = opts.description;
	if (opts.url) place.url = opts.url.startsWith("http") ? opts.url : `${SITE_URL}${opts.url}`;
	if (opts.containedInPlace) {
		place.containedInPlace = {
			"@type": opts.containedInPlace.type ?? "Place",
			name: opts.containedInPlace.name,
		};
	}
	if (opts.geo) {
		place.geo = {
			"@type": "GeoCoordinates",
			latitude: opts.geo.latitude,
			longitude: opts.geo.longitude,
		};
	}
	return place;
}

/**
 * AboutPage — entity-anker voor /over-ons. Verbindt de pagina met de
 * canonieke Organization-`@id` zodat Google "About this site" + Knowledge
 * Graph signalen kan koppelen.
 */
export function aboutPageSchema(opts: {
	url: string;
	name?: string;
	description?: string;
	primaryImageOfPage?: string;
	mainEntityId?: string;
}) {
	const url = opts.url.startsWith("http") ? opts.url : `${SITE_URL}${opts.url}`;
	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "AboutPage",
		"@id": `${url}#aboutpage`,
		url,
		mainEntity: { "@id": opts.mainEntityId ?? ORG_ID },
	};
	if (opts.name) schema.name = opts.name;
	if (opts.description) schema.description = opts.description;
	if (opts.primaryImageOfPage) {
		schema.primaryImageOfPage = opts.primaryImageOfPage.startsWith("http")
			? opts.primaryImageOfPage
			: `${SITE_URL}${opts.primaryImageOfPage}`;
	}
	return schema;
}

/**
 * Person — gebruik voor founders/teamleden zodat de entity-graph
 * `worksFor` Organization en Organization `founder` Person kan referenceren.
 */
export function personSchema(opts: {
	id: string;
	name: string;
	url?: string;
	jobTitle?: string;
	worksForId?: string;
	sameAs?: string[];
	image?: string;
	description?: string;
}) {
	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "Person",
		"@id": opts.id,
		name: opts.name,
	};
	if (opts.url) schema.url = opts.url;
	if (opts.jobTitle) schema.jobTitle = opts.jobTitle;
	if (opts.worksForId) schema.worksFor = { "@id": opts.worksForId };
	if (opts.sameAs && opts.sameAs.length > 0) schema.sameAs = opts.sameAs;
	if (opts.image) {
		schema.image = opts.image.startsWith("http") ? opts.image : `${SITE_URL}${opts.image}`;
	}
	if (opts.description) schema.description = opts.description;
	return schema;
}

/**
 * NewsArticle — voor `/nieuws/[slug]` pagina's. NIET gebruikt door deze
 * helper-file zelf; een aparte agent rolt dit uit op de news-detail-route
 * (zie `docs/seo/2026-05-10/04-local-citations-entity-seo.md`).
 *
 * Verwacht: een `Article` met `@type: NewsArticle`, `publisher` als
 * Organization-ref, `mainEntityOfPage` met canonical URL.
 */
export function newsArticleSchema(opts: {
	url: string;
	headline: string;
	description?: string;
	image?: string | string[];
	datePublished: string; // ISO 8601
	dateModified?: string; // ISO 8601
	authorName?: string;
	authorUrl?: string;
	articleSection?: string;
	keywords?: string[];
}) {
	const url = opts.url.startsWith("http") ? opts.url : `${SITE_URL}${opts.url}`;
	const images = Array.isArray(opts.image)
		? opts.image.map((i) => (i.startsWith("http") ? i : `${SITE_URL}${i}`))
		: opts.image
			? [opts.image.startsWith("http") ? opts.image : `${SITE_URL}${opts.image}`]
			: undefined;

	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "NewsArticle",
		"@id": `${url}#newsarticle`,
		mainEntityOfPage: { "@type": "WebPage", "@id": url },
		headline: opts.headline,
		datePublished: opts.datePublished,
		publisher: buildOrganizationPublisher(),
	};
	if (opts.description) schema.description = opts.description;
	if (images) schema.image = images;
	if (opts.dateModified) schema.dateModified = opts.dateModified;
	if (opts.authorName) {
		schema.author = {
			"@type": "Person",
			name: opts.authorName,
			...(opts.authorUrl ? { url: opts.authorUrl } : {}),
		};
	}
	if (opts.articleSection) schema.articleSection = opts.articleSection;
	if (opts.keywords && opts.keywords.length > 0) schema.keywords = opts.keywords;
	return schema;
}

/**
 * CollectionPage helper voor /categorie/[slug] (en later andere category-style
 * pages). Beschrijft de pagina als verzameling bedrijven in een categorie, met
 * een ItemList als `mainEntity`. items-cap op 10 (eerste-10-pagina-bedrijven)
 * volstaat voor Google's parsing — méér geeft geen rich-result-voordeel en
 * vergroot de payload nodeloos.
 *
 * Anti-pattern: noem geen `aggregateRating` op een categorie-page. Google
 * (research §4) ziet dat als spam tenzij er per-listing daadwerkelijk reviews
 * zijn — die hebben we niet.
 */
export function buildCategoryCollectionSchema(opts: {
	categoryName: string;
	categorySlug: string;
	description: string;
	businessCount: number;
	sampleBusinesses: { slug: string; name: string }[];
	startPosition?: number; // voor paginated pages — default 1
}) {
	const start = opts.startPosition ?? 1;
	const items = opts.sampleBusinesses.slice(0, 10);
	const schema: Record<string, unknown> = {
		"@context": "https://schema.org",
		"@type": "CollectionPage",
		"@id": `${SITE_URL}/categorie/${opts.categorySlug}#collectionpage`,
		name: `Bedrijven in ${opts.categoryName} in de Kempen`,
		description: opts.description,
		url: `${SITE_URL}/categorie/${opts.categorySlug}`,
		isPartOf: {
			"@type": "WebSite",
			name: ORG_NAME,
			url: SITE_URL,
		},
		mainEntity: {
			"@type": "ItemList",
			numberOfItems: opts.businessCount,
			itemListElement: items.map((b, i) => ({
				"@type": "ListItem",
				position: start + i,
				url: `${SITE_URL}/bedrijvengids/${b.slug}`,
				name: b.name,
			})),
		},
	};
	return schema;
}

/**
 * Helper that returns a serialized JSON-LD payload for use with
 * `<Script type="application/ld+json" dangerouslySetInnerHTML={{ __html: ... }}>`.
 * Accepts a single graph node or an `@graph` array.
 */
export function injectJsonLd(graph: Json): string {
	return JSON.stringify(graph);
}
