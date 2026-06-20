# Lokaal Ondernemersplatform — open template

> Een gratis, non-profit bedrijvengids + community-platform voor een regio, gebouwd met moderne webtechnologie. Dit is de open-source template achter **[Ondernemen in de Kempen](https://www.ondernemenindekempen.nl)** — vrijgegeven zodat jij hetzelfde kunt opzetten voor jóuw regio.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](./LICENSE)
![Next.js](https://img.shields.io/badge/Next.js-15-black)
![TypeScript](https://img.shields.io/badge/TypeScript-5-blue)
![SQLite](https://img.shields.io/badge/SQLite-better--sqlite3-green)

**English TL;DR:** This is a production-ready, self-hostable directory + community platform for a local region (businesses, news, events, knowledge base, classifieds, associations). Built with Next.js 15, SQLite and Docker — runs on a single small server for a few euro a year. Fork it, rebrand it (see the [Rebranding-checklist](#-rebranding-checklist)), and launch your own.

---

## Waarom dit bestaat

Veel regio's hebben geen goede, gratis plek waar lokale ondernemers vindbaar zijn. Commerciële gidsen verkopen je data of zetten je achter een betaalmuur. Dit platform is bewust het tegenovergestelde:

- **Altijd gratis** — geen betaalmuur, geen premium listings
- **Non-profit** — gegevens worden niet verkocht
- **Lokaal** — gebouwd rond één regio en haar gemeenten
- **Transparant** — open source, en open over hoe het gebouwd is (grotendeels met AI)
- **Goedkoop te draaien** — één SQLite-bestand, één Docker-container, draait jaren op een Mac mini of kleine VPS

Het origineel draait voor de **Kempen** (Noord-Brabant / Belgische grens). Deze template is geanonimiseerd zodat je 'm voor elke regio kunt inzetten.

## Wat zit erin

Een volledig werkend platform, niet alleen een skelet:

| Module | Wat het doet |
|---|---|
| **Bedrijvengids** | Doorzoekbare, filterbare bedrijfsprofielen met categorieën, tags, kaart (Leaflet), logo + foto's |
| **Categorieën & regio's** | Hiërarchische taxonomie + per-gemeente landingspagina's (SEO) |
| **Profiel claimen** | Ondernemers claimen hun profiel via magic-link, bewerken het zelf (eigen auth) |
| **Kennisbank** | Artikelen/gidsen met categorieën, FAQ-extractie, schema.org |
| **Nieuws & RSS-feeds** | Aggregatie van regionale feeds + eigen nieuwsberichten + syndicatie (RSS out) |
| **Evenementen** | Agenda met terugkerende events en jaarprogramma's |
| **Vraag & aanbod** | Classifieds met afbeeldingen en expiratie |
| **Community/forum** | Threads, reacties, mentions, trust-levels, moderatie |
| **Ondernemersverenigingen** | Verenigingsprofielen gekoppeld aan gemeenten en leden |
| **Survey & roadmap** | Publieke enquêtes + roadmap-stemmen (cookieloos, IP+UA-hash dedup) |
| **Transparantie** | Open dashboard over hoe en waarmee het platform gebouwd is |
| **Admin-dashboard** | Moderatie, berichten, persreleases, outreach, feedback — alles via UI |
| **E-mail** | Uitgaand via SMTP/SES, inkomend via een Cloudflare Email Worker |
| **Privacy-vriendelijke analytics** | Cloudflare edge-statistieken, geen tracking-cookies |
| **SEO-stack** | Sitemaps, IndexNow, Google Search Console-integratie, OG-images |

## Tech-stack

- **Framework:** Next.js 15 (App Router, React 19, standalone output)
- **Taal:** TypeScript 5
- **Styling:** Tailwind CSS 4
- **Database:** SQLite via `better-sqlite3` + Drizzle ORM (incl. FTS5 full-text search)
- **Linting/format:** Biome
- **Tests:** Vitest (unit) + Playwright (e2e)
- **Mail:** Nodemailer (SMTP/Amazon SES) + Cloudflare Email Worker (inbound)
- **Deploy:** Docker (standalone) achter een reverse proxy (bv. Caddy) + Cloudflare Tunnel

Bewuste keuze voor **SQLite + één container**: geen aparte databaseserver, geen cloud-rekening die met je verkeer meeschaalt. Eén bestand backuppen = klaar.

## Snel starten (lokaal)

**Vereisten:** Node.js 20+ en [Bun](https://bun.sh) of npm. (`tsx` wordt als devDependency meegeleverd voor de scripts.)

```bash
# 1. Dependencies
npm install            # of: bun install

# 2. Configuratie
cp .env.example .env.local
#   open .env.local en vul minimaal ADMIN_PASSWORD + SURVEY_SALT in

# 3. Database opzetten + vullen met voorbeelddata
npm run db:push        # schema naar ./data/oidk.db
npm run db:setup       # extra tabellen (claims, analytics, forum, etc.)
npm run db:fts         # full-text search index
npm run db:seed        # categorieën + tags + voorbeeldbedrijven

# 4. Admin-account aanmaken
npm run db:setup-admin

# 5. Draaien
npm run dev            # http://localhost:3000
```

De seed (`scripts/seed.ts`) zet de complete categorie-taxonomie en een paar **fictieve** voorbeeldbedrijven klaar — vervang die door je eigen data.

## Projectstructuur

```
src/
  app/                 Next.js App Router
    (public)/          publieke pagina's (gids, regio, kennisbank, community, ...)
    admin/             admin-dashboard (moderatie, berichten, pers, outreach)
    api/               route handlers
  lib/
    db/schema/         Drizzle-schema's (één bestand per domein)
    email/  feeds/  community/  press/  syndication/  ...
  components/          herbruikbare UI
  middleware.ts
scripts/               db-setup + seed (CLI via tsx)
workers/email-inbound/ Cloudflare Email Worker (inkomende mail → webhook)
e2e/                   Playwright-tests
Dockerfile, docker-compose.yml, deploy.sh
```

## Configuratie

Alle instellingen via environment-variabelen (zie `.env.example`):

| Variabele | Verplicht | Wat |
|---|---|---|
| `DATABASE_URL` | ✓ | Pad naar SQLite-bestand (default `./data/oidk.db`) |
| `NEXT_PUBLIC_SITE_URL` | ✓ | Publieke URL van je site |
| `ADMIN_PASSWORD` | ✓ | Wachtwoord voor het admin-dashboard |
| `SURVEY_SALT` | ✓ in prod | Min. 16 tekens; hasht IP+UA voor cookieloze dedup |
| `SMTP_*`, `EMAIL_FROM` | mail | SMTP/SES voor uitgaande mail |
| `INBOUND_WEBHOOK_SECRET` | mail in | Gedeeld geheim met de Cloudflare Email Worker |
| `CONTACT_EMAIL` | – | Ontvanger contactformulier |
| `TELEGRAM_*` | – | Optionele notificaties |
| `FAL_KEY` | – | fal.ai voor AI-gegenereerde afbeeldingen |
| `INDEXNOW_KEY` | – | Directe indexering bij Bing/Yandex |
| `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ZONE_ID` | – | Privacy-vriendelijke analytics |

> **Commit nooit je echte `.env`.** Secrets, de database (`data/`) en uploads staan in `.gitignore` en horen daar te blijven.

## Deployment

Productie draait als Docker standalone-container. Zie **[docs/DEPLOYMENT.md](./docs/DEPLOYMENT.md)** voor de volledige gids. Kort:

```bash
export DEPLOY_HOST=jouw-server          # SSH-host/alias
export DEPLOY_DIR=/srv/docker/app       # repo-pad op de server
./deploy.sh --init                      # eerste deploy: build + schema + seed
./deploy.sh                             # daarna: build + herstart
./deploy.sh --rollback                  # vorige image terugzetten
```

Achter een reverse proxy (Caddy/nginx) + bij voorkeur een Cloudflare Tunnel, zodat je geen poorten hoeft open te zetten.

## 🎨 Rebranding-checklist

Deze template draagt nog de identiteit van het origineel als **werkend voorbeeld**. Pas dit aan vóór je live gaat:

- [ ] **Naam & regio** — zoek-vervang "Ondernemen in de Kempen" / "Kempen" door je eigen naam en regio
- [ ] **NAP & eigenaar** — `src/app/(public)/privacy/page.tsx`, `voorwaarden/page.tsx`, `over-ai/page.tsx`, `over-ons/`, `contact/`, `hulp/` bevatten naam, adres en contactgegevens van het origineel. Vervang ze door die van jou.
- [ ] **Schema.org / author** — `src/app/layout.tsx` en kennisbank-pagina's bevatten een `name`/`url` (organisatie + auteur)
- [ ] **GitHub-links** — `src/app/(public)/transparantie/page.tsx` linkt naar de repo van het origineel
- [ ] **Kleuren & fonts** — pas het palet aan in `src/lib/brand-style-guide.ts` + Tailwind-config
- [ ] **Logo & favicon** — `src/app/icon.tsx` / `apple-icon.tsx` (genereren de favicon in code)
- [ ] **security.txt** — `public/.well-known/security.txt` (placeholders staan klaar)
- [ ] **E-mailadressen** — vervang `info@ondernemenindekempen.nl` e.d. door je eigen domein
- [ ] **Categorie-taxonomie** — `scripts/seed.ts` bevat de Kempen-indeling; pas aan naar jouw regio

Tip: `grep -rni "kempen\|theuws\|ondernemenindekempen" src/` vindt de meeste resten.

## Data importeren

Het origineel migreerde 236 bedrijfsprofielen uit een oude WordPress-site. Die import-scripts (en alle outreach-/content-scripts met persoonsgegevens) zijn bewust **niet** meegeleverd. Bouw je import op het Drizzle-schema in `src/lib/db/schema/businesses.ts` — `scripts/seed.ts` laat het patroon zien.

## Filosofie: open over AI

Dit platform is grotendeels gebouwd met AI-assistentie, en daar is het open over (zie de `/transparantie`- en `/over-ai`-pagina's). De overtuiging: AI inzetten is prima, mits je er **transparant** over bent en de kwaliteit zelf bewaakt. Neem die houding gerust over — of niet; het is jouw platform.

## Bijdragen

Pull requests welkom — zie **[CONTRIBUTING.md](./CONTRIBUTING.md)**. Bugs en ideeën via Issues.

## Licentie

[MIT](./LICENSE) © Richard Theuws / Theuws Consulting. Gebruik het, fork het, verbeter het. Een vermelding of terugkoppeling waarderen we, maar is niet verplicht.

---

*Bouw je hiermee een platform voor jouw regio? Laat het weten — we linken graag naar andere lokale initiatieven.*
