# Changelog

Alle noemenswaardige wijzigingen aan deze template worden hier bijgehouden.
Formaat volgt [Keep a Changelog](https://keepachangelog.com/), versies volgen [SemVer](https://semver.org/).

## [1.0.1] — 2026-12-01

### Opgelost
- Server actions in `pers`, `tags` en `categorieen` controleerden de admin-sessie niet. Een server action is een
  open endpoint, en de middleware kijkt alleen naar de vorm van het cookie. Nu begint elke action met
  `requireAdmin()` (`src/lib/auth.ts`).
- `src/app/server-actions-auth.test.ts` faalt voortaan als een geëxporteerde server action onder admin of profiel
  geen sessiecontrole doet.

## [1.0.0] — 2026-06-20

### Toegevoegd
- Eerste publieke release van de open template, afgeleid van het productieplatform
  [Ondernemen in de Kempen](https://www.ondernemenindekempen.nl).
- Volledig werkend platform: bedrijvengids, categorieën & regiopagina's, profiel-claimen,
  kennisbank, nieuws + RSS-feeds, evenementen, vraag & aanbod, community/forum,
  ondernemersverenigingen, survey & roadmap, transparantie en admin-dashboard.
- Next.js 15 (App Router, React 19) + TypeScript 5 + Tailwind CSS 4.
- SQLite (better-sqlite3) + Drizzle ORM met FTS5 full-text search.
- Docker standalone-deploy met `deploy.sh` (init/migrate/rollback/run-script).
- Cloudflare Email Worker voor inkomende mail; SMTP/SES voor uitgaande mail.
- Privacy-vriendelijke analytics, IndexNow, Google Search Console-integratie, sitemaps.
- Seed met de volledige categorie-taxonomie + fictieve voorbeeldbedrijven.

### Verwijderd t.o.v. het privé-origineel
- Alle persoonsgegevens van derden (pers-, verenigings- en outreach-contacten).
- Interne strategie, planning en infrastructuurdetails (`.claude/`, `docs/seo`, outreach-scripts).
- Projectspecifieke content en afbeeldingen (artikelen, illustraties, uploads).
