import { describe, expect, it } from "vitest";
import {
	ORG_ID,
	PERSON_RICHARD_ID,
	aboutPageSchema,
	buildBedrijfMetaDescription,
	buildBedrijfMetaTitle,
	buildBreadcrumbList,
	buildLocalBusinessRich,
	mapBusinessTypeFromCategories,
	newsArticleSchema,
	personSchema,
	pickPrimaryLabel,
} from "./schemas";

describe("aboutPageSchema", () => {
	it("returns valid JSON-LD with @context and @type", () => {
		const schema = aboutPageSchema({ url: "/over-ons" });
		expect(schema["@context"]).toBe("https://schema.org");
		expect(schema["@type"]).toBe("AboutPage");
	});

	it("links mainEntity to canonical Organization @id by default", () => {
		const schema = aboutPageSchema({ url: "/over-ons" });
		expect(schema.mainEntity).toEqual({ "@id": ORG_ID });
	});

	it("absolutizes a relative url with SITE_URL", () => {
		const schema = aboutPageSchema({ url: "/over-ons" });
		expect(schema.url).toBe("https://www.ondernemenindekempen.nl/over-ons");
	});

	it("preserves an absolute url as-is", () => {
		const schema = aboutPageSchema({ url: "https://example.com/about" });
		expect(schema.url).toBe("https://example.com/about");
	});

	it("includes a stable @id derived from the page url", () => {
		const schema = aboutPageSchema({ url: "/over-ons" });
		expect(schema["@id"]).toBe("https://www.ondernemenindekempen.nl/over-ons#aboutpage");
	});

	it("absolutizes a relative primaryImageOfPage", () => {
		const schema = aboutPageSchema({
			url: "/over-ons",
			primaryImageOfPage: "/uploads/pages/og-over-ons.webp",
		});
		expect(schema.primaryImageOfPage).toBe(
			"https://www.ondernemenindekempen.nl/uploads/pages/og-over-ons.webp",
		);
	});

	it("supports a custom mainEntityId override", () => {
		const schema = aboutPageSchema({ url: "/over-ons", mainEntityId: "https://other/#org" });
		expect(schema.mainEntity).toEqual({ "@id": "https://other/#org" });
	});

	it("omits optional fields when not provided", () => {
		const schema = aboutPageSchema({ url: "/over-ons" });
		expect(schema.name).toBeUndefined();
		expect(schema.description).toBeUndefined();
		expect(schema.primaryImageOfPage).toBeUndefined();
	});

	it("survives JSON-serialization round trip", () => {
		const schema = aboutPageSchema({
			url: "/over-ons",
			name: "Over OIDK",
			description: "Het verhaal",
		});
		const json = JSON.stringify(schema);
		const parsed = JSON.parse(json);
		expect(parsed["@type"]).toBe("AboutPage");
		expect(parsed.name).toBe("Over OIDK");
	});
});

describe("personSchema", () => {
	it("returns valid JSON-LD with @context, @type and @id", () => {
		const schema = personSchema({ id: PERSON_RICHARD_ID, name: "Richard Theuws" });
		expect(schema["@context"]).toBe("https://schema.org");
		expect(schema["@type"]).toBe("Person");
		expect(schema["@id"]).toBe(PERSON_RICHARD_ID);
	});

	it("requires name and id", () => {
		const schema = personSchema({ id: "https://x/#p", name: "Jan Jansen" });
		expect(schema.name).toBe("Jan Jansen");
	});

	it("links worksFor to Organization @id when provided", () => {
		const schema = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			worksForId: ORG_ID,
		});
		expect(schema.worksFor).toEqual({ "@id": ORG_ID });
	});

	it("includes sameAs only when non-empty", () => {
		const withLinks = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			sameAs: ["https://theuws.com"],
		});
		expect(withLinks.sameAs).toEqual(["https://theuws.com"]);

		const withoutLinks = personSchema({ id: PERSON_RICHARD_ID, name: "Richard Theuws" });
		expect(withoutLinks.sameAs).toBeUndefined();

		const emptyLinks = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			sameAs: [],
		});
		expect(emptyLinks.sameAs).toBeUndefined();
	});

	it("absolutizes a relative image with SITE_URL", () => {
		const schema = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			image: "/uploads/pages/richard-podium.webp",
		});
		expect(schema.image).toBe(
			"https://www.ondernemenindekempen.nl/uploads/pages/richard-podium.webp",
		);
	});

	it("preserves an absolute image url as-is", () => {
		const schema = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			image: "https://cdn.example/portrait.jpg",
		});
		expect(schema.image).toBe("https://cdn.example/portrait.jpg");
	});

	it("survives JSON-serialization round trip", () => {
		const schema = personSchema({
			id: PERSON_RICHARD_ID,
			name: "Richard Theuws",
			jobTitle: "Founder",
			worksForId: ORG_ID,
			sameAs: ["https://theuws.com"],
		});
		const parsed = JSON.parse(JSON.stringify(schema));
		expect(parsed["@type"]).toBe("Person");
		expect(parsed.jobTitle).toBe("Founder");
		expect(parsed.worksFor["@id"]).toBe(ORG_ID);
	});
});

describe("newsArticleSchema", () => {
	it("emits NewsArticle with required fields and publisher Organization", () => {
		const schema = newsArticleSchema({
			url: "/nieuws/test-artikel",
			headline: "Test artikel",
			datePublished: "2026-05-10T10:00:00+02:00",
		});
		expect(schema["@context"]).toBe("https://schema.org");
		expect(schema["@type"]).toBe("NewsArticle");
		expect(schema.headline).toBe("Test artikel");
		expect(schema.publisher).toBeDefined();
	});
});

describe("mapBusinessTypeFromCategories", () => {
	it("maps horeca categories to Restaurant", () => {
		expect(mapBusinessTypeFromCategories(["horeca-catering-sport-en-recreatie"])).toBe(
			"Restaurant",
		);
	});

	it("maps detailhandel to Store", () => {
		expect(mapBusinessTypeFromCategories(["detailhandel-en-ambachten"])).toBe("Store");
	});

	it("maps groothandel to Store", () => {
		expect(mapBusinessTypeFromCategories(["groothandel"])).toBe("Store");
	});

	it("maps zakelijke dienstverlening to ProfessionalService", () => {
		expect(mapBusinessTypeFromCategories(["zakelijke-en-persoonlijke-dienstverlening"])).toBe(
			"ProfessionalService",
		);
	});

	it("maps zorg to MedicalBusiness", () => {
		expect(mapBusinessTypeFromCategories(["zorg"])).toBe("MedicalBusiness");
	});

	it("maps kinderopvang to ChildCare", () => {
		expect(mapBusinessTypeFromCategories(["kinderopvang"])).toBe("ChildCare");
	});

	it("falls back to LocalBusiness when no category", () => {
		expect(mapBusinessTypeFromCategories([])).toBe("LocalBusiness");
	});

	it("falls back to LocalBusiness for unrecognised slugs", () => {
		expect(mapBusinessTypeFromCategories(["bouwnijverheid", "industrie"])).toBe("LocalBusiness");
	});

	it("first match wins when categories conflict", () => {
		expect(
			mapBusinessTypeFromCategories(["horeca-catering-sport-en-recreatie", "groothandel"]),
		).toBe("Restaurant");
	});
});

describe("pickPrimaryLabel", () => {
	it("picks the first functional tag (intent-signal) over a category", () => {
		expect(pickPrimaryLabel(["Kapper"], ["Detailhandel en ambachten"])).toBe("kapper");
	});

	it("skips a product/brand-noise tag and falls through to the next usable tag", () => {
		// kapperzzz-2 in prod: tags = haar, haarverzorging, Kapper, styling
		expect(pickPrimaryLabel(["haar", "haarverzorging", "Kapper", "styling"], [])).toBe("haar");
	});

	it("the product-merk-geval: lone brand tag 'L oreal' is rejected, falls through to category", () => {
		// kapperzzz (id 105) in prod: only tag "L oreal", category "Detailhandel en ambachten".
		// "L oreal" is garbled brand-casing (1-letter first word) → skipped.
		// "Detailhandel en ambachten" is 3 words → not a functional label → null.
		// Result: no nonsense label, title falls back to name + city.
		expect(pickPrimaryLabel(["L oreal"], ["Detailhandel en ambachten"])).toBeNull();
	});

	it("uses a two-word category when it is a clean functional label", () => {
		expect(pickPrimaryLabel([], ["Zakelijke dienstverlening"])).toBe("zakelijke dienstverlening");
	});

	it("rejects hashtag/quote/slash free-text tags", () => {
		expect(pickPrimaryLabel(["#GratisEbooks", '"hotel', "ICT/infra"], [])).toBeNull();
	});

	it("rejects tags containing digits (product/model fragments)", () => {
		expect(pickPrimaryLabel(["3D CAD", "50-plus"], [])).toBeNull();
	});

	it("rejects garbled leading-punctuation imports like '. Banden'", () => {
		expect(pickPrimaryLabel([". Banden"], [])).toBeNull();
	});

	it("rejects multi-word descriptions (3+ words)", () => {
		expect(pickPrimaryLabel(["annleg netwerken servers"], [])).toBeNull();
	});

	it("rejects overly long labels", () => {
		expect(pickPrimaryLabel(["allesomvattende dienstverlening"], [])).toBeNull();
	});

	it("returns null when no tags and no categories", () => {
		expect(pickPrimaryLabel([], [])).toBeNull();
	});

	it("ignores null/undefined entries gracefully", () => {
		expect(pickPrimaryLabel([null, undefined, "Stukadoor"], [])).toBe("stukadoor");
	});

	it("lowercases the chosen label", () => {
		expect(pickPrimaryLabel(["Tandarts"], [])).toBe("tandarts");
	});
});

describe("buildBedrijfMetaTitle", () => {
	it("includes name, city and brand suffix", () => {
		const out = buildBedrijfMetaTitle({ name: "Schippers", city: "Bladel" });
		expect(out).toContain("Schippers");
		expect(out).toContain("Bladel");
		expect(out).toContain("Ondernemen in de Kempen");
	});

	it("respects max length of 60 chars by default", () => {
		const out = buildBedrijfMetaTitle({
			name: "Een hele lange bedrijfsnaam met veel woorden BV",
			city: "Eindhoven",
		});
		expect(out.length).toBeLessThanOrEqual(60);
	});

	it("drops brand suffix before city when too long", () => {
		const longName = "Bedrijfsnaam Met Behoorlijk Veel Tekens";
		const out = buildBedrijfMetaTitle({ name: longName, city: "Hilvarenbeek" });
		expect(out.length).toBeLessThanOrEqual(60);
		// Should still contain the city
		expect(out).toContain("Hilvarenbeek");
	});

	it("works without a city", () => {
		const out = buildBedrijfMetaTitle({ name: "Schippers", city: null });
		expect(out).toBe("Schippers | Ondernemen in de Kempen");
	});

	it("inserts primaryLabel between name and city for intent-signaling", () => {
		const out = buildBedrijfMetaTitle({
			name: "Kapperzzz",
			city: "Hapert",
			primaryLabel: "kapper",
		});
		expect(out).toBe("Kapperzzz — Kapper in Hapert | Ondernemen in de Kempen");
	});

	it("skips primaryLabel when it is a substring of the name (avoid double-label)", () => {
		const out = buildBedrijfMetaTitle({
			name: "Tandarts Smit",
			city: "Bladel",
			primaryLabel: "tandarts",
		});
		expect(out).toBe("Tandarts Smit — Bladel | Ondernemen in de Kempen");
	});

	it("drops primaryLabel first when budget tight", () => {
		const out = buildBedrijfMetaTitle({
			name: "Hele Lange Bedrijfsnaam BV",
			city: "Hilvarenbeek",
			primaryLabel: "advies",
		});
		expect(out.length).toBeLessThanOrEqual(60);
		expect(out).toContain("Hilvarenbeek");
	});
});

describe("buildBedrijfMetaDescription", () => {
	it("uses shortDescription, plaats and telefoon", () => {
		const out = buildBedrijfMetaDescription({
			name: "Schippers",
			shortDescription: "Specialist in agrarische installaties",
			city: "Bladel",
			phone: "0497-123456",
		});
		expect(out).toContain("agrarische");
		expect(out).toContain("Bladel");
		expect(out).toContain("0497-123456");
	});

	it("falls back to name when no shortDescription", () => {
		const out = buildBedrijfMetaDescription({
			name: "Theuws Consulting",
			shortDescription: null,
			city: "Eersel",
			phone: null,
		});
		expect(out).toContain("Theuws Consulting");
		expect(out).toContain("Eersel");
	});

	it("respects max length", () => {
		const longDesc = "A".repeat(300);
		const out = buildBedrijfMetaDescription({
			name: "Test",
			shortDescription: longDesc,
			city: "Eindhoven",
			phone: "040-1234567",
			maxLength: 155,
		});
		expect(out.length).toBeLessThanOrEqual(155);
	});

	it("does NOT use the old generic 'Lees meer over X bij OIDK' template", () => {
		const out = buildBedrijfMetaDescription({
			name: "Schippers",
			shortDescription: "Installateur",
			city: "Bladel",
			phone: null,
		});
		expect(out.toLowerCase()).not.toContain("lees meer over");
		expect(out.toLowerCase()).not.toContain("bekijk het profiel");
	});

	it("breaks shortDescription on word boundary, not mid-word", () => {
		const out = buildBedrijfMetaDescription({
			name: "X",
			shortDescription:
				"Een uitgebreide omschrijving die de tachtig tekens flink overschrijdt en netjes moet stoppen",
			city: null,
			phone: null,
		});
		// Should not end in a half-cut word like "uitgebreid" + half letters
		// It should end with an ellipsis or punctuation, never a cut-off letter+space
		expect(out.endsWith("…") || out.endsWith(".")).toBe(true);
	});
});

describe("buildLocalBusinessRich", () => {
	const baseBusiness = {
		id: 1,
		slug: "test-bedrijf",
		name: "Test Bedrijf",
		shortDescription: "Korte omschrijving",
		longDescription: "Lange omschrijving van het bedrijf",
		website: "test-bedrijf.nl",
		phone: "040-1234567",
		logoUrl: "/uploads/logos/test.png",
		imageUrls: ["/uploads/photos/1.jpg", "/uploads/photos/2.jpg"],
		street: "Hoofdstraat 1",
		postalCode: "5521AA",
		city: "Eersel",
		lat: 51.36,
		lng: 5.32,
	};

	it("uses category-aware @type", () => {
		const schema = buildLocalBusinessRich(baseBusiness, {
			addressCountry: "NL",
			categorySlugs: ["horeca-catering-sport-en-recreatie"],
		});
		expect(schema["@type"]).toBe("Restaurant");
	});

	it("falls back to LocalBusiness when no categorySlugs", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema["@type"]).toBe("LocalBusiness");
	});

	it("emits an image array when both logo and imageUrls are present", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(Array.isArray(schema.image)).toBe(true);
		const images = schema.image as string[];
		expect(images.length).toBe(3);
		expect(images[0]).toContain("test.png");
		// Relative paths are resolved to absolute SITE_URL
		expect(images[0]).toMatch(/^https:\/\//);
	});

	it("emits a single image string when only the logo is present", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, imageUrls: [] },
			{ addressCountry: "NL" },
		);
		expect(typeof schema.image).toBe("string");
	});

	it("includes areaServed with city + De Kempen", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		const area = schema.areaServed as Record<string, unknown>[];
		expect(area).toHaveLength(2);
		expect(area[0]).toMatchObject({ "@type": "AdministrativeArea", name: "Eersel" });
		expect(area[1]).toMatchObject({ "@type": "Place", name: "De Kempen, Noord-Brabant" });
	});

	it("emits openingHours when provided", () => {
		const schema = buildLocalBusinessRich(baseBusiness, {
			addressCountry: "NL",
			openingHours: ["Mo-Fr 09:00-17:00"],
		});
		expect(schema.openingHours).toEqual(["Mo-Fr 09:00-17:00"]);
	});

	it("emits priceRange when provided", () => {
		const schema = buildLocalBusinessRich(baseBusiness, {
			addressCountry: "NL",
			priceRange: "€€",
		});
		expect(schema.priceRange).toBe("€€");
	});

	it("does NOT emit aggregateRating (anti-spam regel)", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema.aggregateRating).toBeUndefined();
	});

	it("emits @id and url", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema["@id"]).toBe("https://www.ondernemenindekempen.nl/bedrijvengids/test-bedrijf");
		expect(schema.url).toBe("https://test-bedrijf.nl");
	});

	it("falls back url to OIDK profile when website is empty", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, website: null },
			{ addressCountry: "NL" },
		);
		expect(schema.url).toBe("https://www.ondernemenindekempen.nl/bedrijvengids/test-bedrijf");
	});

	it("includes address with addressCountry", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		const address = schema.address as Record<string, unknown>;
		expect(address.addressCountry).toBe("NL");
		expect(address.addressLocality).toBe("Eersel");
		expect(address.streetAddress).toBe("Hoofdstraat 1");
	});

	it("omits address when no street/postal/city", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, street: null, postalCode: null, city: null },
			{ addressCountry: "NL" },
		);
		expect(schema.address).toBeUndefined();
	});

	it("emits top-level email when provided", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, email: "info@test.nl" },
			{ addressCountry: "NL" },
		);
		expect(schema.email).toBe("info@test.nl");
	});

	it("omits email when not provided", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema.email).toBeUndefined();
	});

	it("emits KvK identifier for NL-bedrijf", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, kvk: "17075714" },
			{ addressCountry: "NL" },
		);
		expect(schema.identifier).toEqual({
			"@type": "PropertyValue",
			propertyID: "KvK",
			value: "17075714",
		});
	});

	it("emits KBO identifier for BE-bedrijf", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, kvk: null, kboNumber: "0123.456.789" },
			{ addressCountry: "BE" },
		);
		expect(schema.identifier).toEqual({
			"@type": "PropertyValue",
			propertyID: "KBO",
			value: "0123.456.789",
		});
	});

	it("emits identifier array when both KvK and KBO present", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, kvk: "17075714", kboNumber: "0123.456.789" },
			{ addressCountry: "NL" },
		);
		expect(Array.isArray(schema.identifier)).toBe(true);
		expect(schema.identifier).toHaveLength(2);
	});

	it("omits identifier when no kvk or kbo", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema.identifier).toBeUndefined();
	});

	it("emits contactPoint with phone, email and contactPerson when all present", () => {
		const schema = buildLocalBusinessRich(
			{
				...baseBusiness,
				email: "info@test.nl",
				phone: "040-1234567",
				contactPerson: "Jan Jansen",
			},
			{ addressCountry: "NL" },
		);
		const cp = schema.contactPoint as Record<string, unknown>;
		expect(cp).toMatchObject({
			"@type": "ContactPoint",
			contactType: "customer service",
			telephone: "040-1234567",
			email: "info@test.nl",
			name: "Jan Jansen",
		});
		expect(cp.availableLanguage).toEqual(["Dutch"]);
	});

	it("emits contactPoint with only phone when email/contactPerson absent", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, email: null, contactPerson: null, phone: "040-1234567" },
			{ addressCountry: "NL" },
		);
		const cp = schema.contactPoint as Record<string, unknown>;
		expect(cp.telephone).toBe("040-1234567");
		expect(cp.email).toBeUndefined();
		expect(cp.name).toBeUndefined();
	});

	it("omits contactPoint entirely when no phone/email/contactPerson", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, phone: null, email: null, contactPerson: null },
			{ addressCountry: "NL" },
		);
		expect(schema.contactPoint).toBeUndefined();
	});

	it("omits openingHoursSpecification key when openingHours not provided", () => {
		// Anti-spam: nooit fake openingHours emitten als veld niet bestaat in DB
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema.openingHours).toBeUndefined();
		expect(schema.openingHoursSpecification).toBeUndefined();
	});

	it("omits geo when lat or lng missing", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, lat: null, lng: null },
			{ addressCountry: "NL" },
		);
		expect(schema.geo).toBeUndefined();
	});

	it("emits geo with both coordinates when present", () => {
		const schema = buildLocalBusinessRich(baseBusiness, { addressCountry: "NL" });
		expect(schema.geo).toMatchObject({
			"@type": "GeoCoordinates",
			latitude: 51.36,
			longitude: 5.32,
		});
	});

	it("emits BE addressCountry for Belgisch bedrijf", () => {
		const schema = buildLocalBusinessRich(
			{ ...baseBusiness, city: "Lommel" },
			{ addressCountry: "BE" },
		);
		const address = schema.address as Record<string, unknown>;
		expect(address.addressCountry).toBe("BE");
		expect(address.addressLocality).toBe("Lommel");
	});
});

describe("buildBreadcrumbList (4-level path for bedrijf)", () => {
	it("emits BreadcrumbList with 4 levels Home → Bedrijvengids → Categorie → Bedrijf", () => {
		const schema = buildBreadcrumbList([
			{ name: "Home", url: "/" },
			{ name: "Bedrijvengids", url: "/bedrijvengids" },
			{ name: "Bouwnijverheid", url: "/categorie/bouwnijverheid" },
			{ name: "Schippers Bladel" },
		]);
		expect(schema["@type"]).toBe("BreadcrumbList");
		const items = schema.itemListElement as Record<string, unknown>[];
		expect(items).toHaveLength(4);
		expect(items[0]).toMatchObject({ position: 1, name: "Home" });
		expect(items[3]).toMatchObject({ position: 4, name: "Schippers Bladel" });
		// Last item should not have an `item` URL (current page)
		expect(items[3].item).toBeUndefined();
		// Intermediate items should have absolute URLs
		expect(items[2].item).toBe("https://www.ondernemenindekempen.nl/categorie/bouwnijverheid");
	});
});
