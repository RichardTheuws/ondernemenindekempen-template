import Database from "better-sqlite3";

const databaseUrl = process.env.DATABASE_URL ?? "./data/oidk.db";
const db = new Database(databaseUrl);
db.pragma("journal_mode = WAL");
db.pragma("foreign_keys = ON");

console.log("Seeding message templates...");

const templates = [
	{
		id: "aanmelding-goedgekeurd",
		name: "Aanmelding goedgekeurd",
		subject: "Uw bedrijf is opgenomen op ondernemenindekempen.nl",
		body: `Beste {{contactpersoon}},

Goed nieuws! Uw bedrijf {{bedrijfsnaam}} is opgenomen in de bedrijvengids van Ondernemen in de Kempen.

Uw bedrijfsprofiel is nu zichtbaar op:
https://www.ondernemenindekempen.nl/bedrijvengids/{{slug}}

Wilt u uw profiel zelf beheren? Claim uw profiel op:
https://www.ondernemenindekempen.nl/profiel-claimen

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "info",
		sortOrder: 1,
	},
	{
		id: "aanmelding-afgewezen",
		name: "Aanmelding afgewezen",
		subject: "Helaas kunnen wij uw aanmelding niet opnemen",
		body: `Beste {{contactpersoon}},

Helaas kunnen wij de aanmelding van {{bedrijfsnaam}} niet opnemen in onze bedrijvengids.

Mocht u vragen hebben, neem dan gerust contact met ons op.

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "info",
		sortOrder: 2,
	},
	{
		id: "info-nodig",
		name: "Aanvullende informatie nodig",
		subject: "Wij hebben nog aanvullende informatie nodig",
		body: `Beste {{contactpersoon}},

Bedankt voor uw aanmelding van {{bedrijfsnaam}} bij Ondernemen in de Kempen.

Om uw profiel compleet te maken hebben wij nog aanvullende informatie nodig:

[Vul hier aan welke informatie nodig is]

Kunt u deze gegevens met ons delen?

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "info",
		sortOrder: 3,
	},
	{
		id: "claim-goedgekeurd",
		name: "Claim goedgekeurd",
		subject: "Uw claim is goedgekeurd — u kunt nu uw profiel beheren",
		body: `Beste {{contactpersoon}},

Uw claim op {{bedrijfsnaam}} is goedgekeurd! U kunt nu uw profiel beheren via uw dashboard:
https://www.ondernemenindekempen.nl/profiel

U kunt nu:
- Uw bedrijfsbeschrijving en contactgegevens bijwerken
- Uw logo en afbeeldingen uploaden
- Nieuwsberichten en evenementen publiceren
- Uw profielstatistieken bekijken

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "claim",
		sortOrder: 4,
	},
	{
		id: "claim-afgewezen",
		name: "Claim afgewezen",
		subject: "Uw claim is helaas afgewezen",
		body: `Beste {{contactpersoon}},

Helaas is uw claim op {{bedrijfsnaam}} afgewezen.

Mocht u vragen hebben of denkt u dat dit een vergissing is, neem dan contact met ons op.

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "claim",
		sortOrder: 5,
	},
	{
		id: "profiel-bijgewerkt",
		name: "Profiel bijgewerkt",
		subject: "Uw bedrijfsprofiel is bijgewerkt",
		body: `Beste {{contactpersoon}},

De gegevens van {{bedrijfsnaam}} op Ondernemen in de Kempen zijn bijgewerkt.

Bekijk uw profiel:
https://www.ondernemenindekempen.nl/bedrijvengids/{{slug}}

Met vriendelijke groet,
Ondernemen in de Kempen`,
		category: "update",
		sortOrder: 6,
	},
];

const now = Math.floor(Date.now() / 1000);

const insert = db.prepare(`
  INSERT OR REPLACE INTO message_templates (id, name, subject, body, category, sort_order, created_at, updated_at)
  VALUES (?, ?, ?, ?, ?, ?, ?, ?)
`);

const transaction = db.transaction(() => {
	for (const t of templates) {
		insert.run(t.id, t.name, t.subject, t.body, t.category, t.sortOrder, now, now);
	}
});

transaction();
console.log(`${templates.length} message templates seeded.`);

db.close();
console.log("Message templates setup compleet.");
