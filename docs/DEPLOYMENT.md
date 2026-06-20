# Deployment

Deze gids beschrijft hoe je het platform in productie draait. Het ontwerp: **één Docker-container met een SQLite-bestand**, achter een reverse proxy. Goedkoop, simpel te backuppen, draait jaren op kleine hardware.

## Architectuur

```
Internet ──▶ Cloudflare (Tunnel/DNS) ──▶ Reverse proxy (Caddy/nginx) ──▶ Docker: app :3000
                                                                            │
                                                          volumes: oidk-data (SQLite) + oidk-uploads
Inkomende e-mail ──▶ Cloudflare Email Worker ──▶ webhook (INBOUND_WEBHOOK_SECRET) ──▶ app
Uitgaande e-mail ──▶ SMTP / Amazon SES
```

- De container exposeert intern poort `3000`, gemapt naar `3004` op de host (pas aan in `docker-compose.yml`).
- `oidk-data` houdt de SQLite-database vast; `oidk-uploads` de geüploade afbeeldingen.
- Een Cloudflare Tunnel is optioneel maar aanbevolen: dan hoef je geen poorten open te zetten.

## Vereisten op de server

- Docker + Docker Compose
- SSH-toegang (de `deploy.sh` werkt via `git pull` op de server)
- Een reverse proxy die `webnet` als extern Docker-netwerk deelt

## Eenmalige setup

```bash
# Op de server: clone de repo naar je deploy-pad
git clone <jouw-repo> /srv/docker/app && cd /srv/docker/app

# Maak het externe netwerk en uploads-volume aan
docker network create webnet
docker volume create oidk-uploads

# Configureer .env (NIET committen)
cp .env.example .env && nano .env
```

Vul in `.env` minimaal `ADMIN_PASSWORD`, `SURVEY_SALT`, `NEXT_PUBLIC_SITE_URL` en je SMTP-gegevens in.

## Deployen vanaf je werkmachine

`deploy.sh` pusht je code, pullt op de server, bouwt het image en herstart de container.

```bash
export DEPLOY_HOST=jouw-server-ssh-alias
export DEPLOY_DIR=/srv/docker/app

./deploy.sh --init       # eerste keer: build + schema push + seed
./deploy.sh              # daarna: build + herstart
./deploy.sh --migrate    # extra tabellen/migraties draaien
./deploy.sh --rollback   # vorige image terugzetten
```

De healthcheck pingt `GET /api/health`. Het script wacht en rapporteert de HTTP-status.

## Database-operaties

| Doel | Commando |
|---|---|
| Schema (her)opbouwen | `docker compose --profile init run --rm db-init` |
| Migraties draaien | `docker compose --profile migrate run --rm db-migrate` |
| Eén script draaien | `docker compose --profile run-script run --rm -e SCRIPT=<naam.ts> db-run-script` |

## E-mail

- **Uitgaand:** vul de `SMTP_*`-variabelen in (Amazon SES of een andere provider).
- **Inkomend:** deploy de Cloudflare Email Worker in `workers/email-inbound/` (`wrangler deploy`). Zet daar hetzelfde geheim als `INBOUND_WEBHOOK_SECRET` in je `.env`. Routeer je mail-adressen in Cloudflare naar de Worker.

## Backups

Het hele systeem is één bestand + één volume:

```bash
# Database
cp /var/lib/docker/volumes/.../oidk.db backups/oidk-$(date +%F).db
# of via het meegeleverde script:
bash scripts/backup-db.sh
```

Plan een nightly backup van zowel `oidk-data` als `oidk-uploads`. Test minstens jaarlijks een restore.

## Updaten

```bash
git pull && ./deploy.sh
```

Breaking schema-wijzigingen? Draai `./deploy.sh --migrate` (of voeg je migratie toe aan het `db-migrate`-profiel in `docker-compose.yml`).
