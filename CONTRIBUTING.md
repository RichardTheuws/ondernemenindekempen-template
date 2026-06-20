# Bijdragen

Leuk dat je wilt bijdragen! Dit is een open template voor lokale ondernemersplatforms.

## Manieren om te helpen

- **Bugs melden** — open een Issue met reproductiestappen
- **Features/ideeën** — open een Issue om het eerst te bespreken
- **Code** — fork, maak een branch, open een pull request
- **Je eigen platform delen** — bouw je hiermee iets voor jouw regio? Laat het weten, we linken graag

## Ontwikkelen

```bash
npm install
cp .env.example .env.local
npm run db:push && npm run db:setup && npm run db:fts && npm run db:seed
npm run dev
```

## Voor je een PR opent

```bash
npm run lint        # Biome — code style + checks
npm run test        # Vitest — unit tests
npm run e2e         # Playwright — end-to-end (optioneel, vereist een draaiende app)
```

- Houd wijzigingen gefocust; vermijd ongerelateerde refactors in dezelfde PR.
- UI-teksten in het **Nederlands**, code en comments in het **Engels**.
- Voeg tests toe bij nieuwe functionaliteit.
- **Commit nooit secrets, de database (`data/`) of uploads** — die staan in `.gitignore`.

## Conventies

- Conventional commits: `feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `perf:`, `style:`, `test:`
- TypeScript strict; volg de bestaande patronen in `src/`.

Bedankt! 🙏
