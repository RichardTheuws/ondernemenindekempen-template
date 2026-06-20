import { mkdirSync } from "node:fs";
import Database from "better-sqlite3";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/better-sqlite3";
import { businesses } from "../src/lib/db/schema/businesses";
import { categories } from "../src/lib/db/schema/categories";
import { businessCategories } from "../src/lib/db/schema/relations";
import { tags } from "../src/lib/db/schema/tags";

// Ensure data directory exists
mkdirSync("./data", { recursive: true });

const sqlite = new Database("./data/oidk.db");
sqlite.pragma("journal_mode = WAL");
sqlite.pragma("foreign_keys = ON");
const db = drizzle(sqlite);

console.log("Seeding database...");

// Insert main categories (based on current site hierarchy)
const mainCategories = [
	{ slug: "agrosector", name: "Agrosector", sortOrder: 1 },
	{ slug: "bouwnijverheid", name: "Bouwnijverheid", sortOrder: 2 },
	{ slug: "detailhandel-en-ambachten", name: "Detailhandel en ambachten", sortOrder: 3 },
	{ slug: "groothandel", name: "Groothandel", sortOrder: 4 },
	{
		slug: "horeca-catering-sport-recreatie",
		name: "Horeca, catering, sport & recreatie",
		sortOrder: 5,
	},
	{ slug: "industrie", name: "Industrie", sortOrder: 6 },
	{ slug: "kinderopvang", name: "Kinderopvang", sortOrder: 7 },
	{ slug: "kunst-cultuur-media", name: "Kunst, cultuur & media", sortOrder: 8 },
	{ slug: "particulier-onderwijs", name: "Particulier onderwijs", sortOrder: 9 },
	{ slug: "vervoer", name: "Vervoer", sortOrder: 10 },
	{ slug: "zakelijke-dienstverlening", name: "Zakelijke dienstverlening", sortOrder: 11 },
	{ slug: "zorg", name: "Zorg", sortOrder: 12 },
];

for (const cat of mainCategories) {
	db.insert(categories).values(cat).onConflictDoNothing().run();
}

console.log(`Inserted ${mainCategories.length} main categories`);

// Insert subcategories
const subCategories = [
	{ slug: "aannemers", name: "Aannemers", parentSlug: "bouwnijverheid", sortOrder: 1 },
	{ slug: "installatie", name: "Installatie", parentSlug: "bouwnijverheid", sortOrder: 2 },
	{ slug: "schilders", name: "Schilders", parentSlug: "bouwnijverheid", sortOrder: 3 },
	{
		slug: "mode-kleding",
		name: "Mode & kleding",
		parentSlug: "detailhandel-en-ambachten",
		sortOrder: 1,
	},
	{
		slug: "wonen-interieur",
		name: "Wonen & interieur",
		parentSlug: "detailhandel-en-ambachten",
		sortOrder: 2,
	},
	{
		slug: "administratie-boekhouding",
		name: "Administratie & boekhouding",
		parentSlug: "zakelijke-dienstverlening",
		sortOrder: 1,
	},
	{
		slug: "ict-webdesign",
		name: "ICT & webdesign",
		parentSlug: "zakelijke-dienstverlening",
		sortOrder: 2,
	},
	{
		slug: "marketing-communicatie",
		name: "Marketing & communicatie",
		parentSlug: "zakelijke-dienstverlening",
		sortOrder: 3,
	},
	{
		slug: "juridisch-advies",
		name: "Juridisch advies",
		parentSlug: "zakelijke-dienstverlening",
		sortOrder: 4,
	},
	{ slug: "fysiotherapie", name: "Fysiotherapie", parentSlug: "zorg", sortOrder: 1 },
	{ slug: "huisartsenpraktijk", name: "Huisartsenpraktijk", parentSlug: "zorg", sortOrder: 2 },
];

for (const sub of subCategories) {
	const parent = db.select().from(categories).where(eq(categories.slug, sub.parentSlug)).get();
	if (parent) {
		db.insert(categories)
			.values({
				slug: sub.slug,
				name: sub.name,
				parentId: parent.id,
				sortOrder: sub.sortOrder,
			})
			.onConflictDoNothing()
			.run();
	}
}

console.log(`Inserted ${subCategories.length} subcategories`);

// Insert sample tags
const sampleTags = [
	"webdesign",
	"marketing",
	"advies",
	"onderhoud",
	"reparatie",
	"installatie",
	"verkoop",
	"verhuur",
	"training",
	"coaching",
	"administratie",
	"boekhouding",
	"belastingen",
	"verzekeringen",
	"financieel-advies",
	"hypotheken",
	"makelaardij",
	"notaris",
	"advocaat",
	"accountant",
];

for (const tagName of sampleTags) {
	db.insert(tags)
		.values({ slug: tagName, name: tagName.replace(/-/g, " ") })
		.onConflictDoNothing()
		.run();
}

console.log(`Inserted ${sampleTags.length} sample tags`);

// Insert sample businesses for development
const sampleBusinesses = [
	{
		slug: "adviesbureau-de-kempen",
		name: "Adviesbureau de Kempen",
		contactPerson: "Voorbeeld Contactpersoon",
		email: "info@voorbeeldbedrijf.nl",
		phone: "06-12345678",
		website: "https://voorbeeldbedrijf.nl",
		street: "Kerkstraat 1",
		city: "Reusel",
		postalCode: "5541 AA",
		province: "Noord-Brabant",
		lat: 51.3592,
		lng: 5.1667,
		shortDescription:
			"Strategisch advies voor ondernemers in de regio. Voorbeeldprofiel voor de seed-data.",
		longDescription:
			"Adviesbureau de Kempen is een fictief voorbeeldbedrijf in de seed-data. Vervang dit door echte profielen of verwijder het na je eerste import.",
		status: "active" as const,
		approvedAt: new Date(),
	},
	{
		slug: "bakkerij-van-den-berg",
		name: "Bakkerij van den Berg",
		contactPerson: "Jan van den Berg",
		email: "info@bakkerijvandenberg.nl",
		phone: "0497-123456",
		website: "https://bakkerijvandenberg.nl",
		street: "Markt 15",
		city: "Eersel",
		postalCode: "5521 AJ",
		province: "Noord-Brabant",
		lat: 51.3575,
		lng: 5.3161,
		shortDescription:
			"Ambachtelijke bakkerij in het hart van Eersel. Dagelijks vers brood en gebak.",
		longDescription:
			"Al meer dan 30 jaar bakken wij dagelijks vers brood, gebak en koekjes met de beste ingrediënten. Onze ambachtelijke werkwijze zorgt voor producten van hoge kwaliteit.",
		status: "active" as const,
		approvedAt: new Date(),
	},
	{
		slug: "installatiebedrijf-kempen",
		name: "Installatiebedrijf Kempen",
		contactPerson: "Piet Jansen",
		email: "info@installatiebedrijfkempen.nl",
		phone: "0497-654321",
		street: "Industrieweg 42",
		city: "Bladel",
		postalCode: "5531 AB",
		province: "Noord-Brabant",
		lat: 51.3667,
		lng: 5.2167,
		shortDescription: "Complete installatie oplossingen voor woning en bedrijf in de Kempen.",
		longDescription:
			"Installatiebedrijf Kempen is uw partner voor alle installatie werkzaamheden. Van verwarming tot elektra, van sanitair tot ventilatie. Wij werken voor particulieren en bedrijven in de hele Kempen.",
		status: "active" as const,
		approvedAt: new Date(),
	},
	{
		slug: "de-kempen-coach",
		name: "De Kempen Coach",
		contactPerson: "Lisa de Vries",
		email: "info@dekempencoach.nl",
		phone: "06-98765432",
		website: "https://dekempencoach.nl",
		street: "Dorpsstraat 8",
		city: "Bergeijk",
		postalCode: "5571 BK",
		province: "Noord-Brabant",
		lat: 51.3194,
		lng: 5.3583,
		shortDescription:
			"Persoonlijke coaching en loopbaanbegeleiding voor ondernemers en professionals.",
		longDescription:
			"De Kempen Coach helpt ondernemers en professionals bij persoonlijke groei, loopbaankeuzes en werk-privé balans. Met een warm en direct aanpak werken we aan concrete resultaten.",
		status: "active" as const,
		approvedAt: new Date(),
	},
	{
		slug: "hoveniersbedrijf-groen-kempen",
		name: "Hoveniersbedrijf Groen Kempen",
		contactPerson: "Tom Willems",
		email: "info@groenkempen.nl",
		phone: "0497-112233",
		street: "Bosweg 22",
		city: "Vessem",
		postalCode: "5512 AB",
		province: "Noord-Brabant",
		lat: 51.4,
		lng: 5.2833,
		shortDescription: "Tuinaanleg, onderhoud en advies door ervaren hoveniers uit de Kempen.",
		longDescription:
			"Hoveniersbedrijf Groen Kempen verzorgt complete tuinaanleg en -onderhoud. Van ontwerp tot uitvoering, wij creëren groene buitenruimtes die passen bij uw wensen en de Brabantse omgeving.",
		status: "active" as const,
		approvedAt: new Date(),
	},
];

for (const biz of sampleBusinesses) {
	db.insert(businesses).values(biz).onConflictDoNothing().run();
}

console.log(`Inserted ${sampleBusinesses.length} sample businesses`);

// Link businesses to categories
const bizCatLinks = [
	{ bizSlug: "theuws-consulting", catSlug: "zakelijke-dienstverlening" },
	{ bizSlug: "theuws-consulting", catSlug: "marketing-communicatie" },
	{ bizSlug: "bakkerij-van-den-berg", catSlug: "detailhandel-en-ambachten" },
	{ bizSlug: "installatiebedrijf-kempen", catSlug: "bouwnijverheid" },
	{ bizSlug: "installatiebedrijf-kempen", catSlug: "installatie" },
	{ bizSlug: "de-kempen-coach", catSlug: "zakelijke-dienstverlening" },
	{ bizSlug: "hoveniersbedrijf-groen-kempen", catSlug: "agrosector" },
];

for (const link of bizCatLinks) {
	const biz = db.select().from(businesses).where(eq(businesses.slug, link.bizSlug)).get();
	const cat = db.select().from(categories).where(eq(categories.slug, link.catSlug)).get();
	if (biz && cat) {
		db.insert(businessCategories)
			.values({ businessId: biz.id, categoryId: cat.id })
			.onConflictDoNothing()
			.run();
	}
}

console.log("Linked businesses to categories");

sqlite.close();
console.log("Seed complete!");
