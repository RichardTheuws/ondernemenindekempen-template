FROM node:22-bookworm-slim AS base

# Install dependencies only when needed
FROM base AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# Build the app
FROM base AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
# Ensure sharp's linux-arm64 libvips binary is present (optional dep can be
# skipped by npm ci on some host/builder combinations, causing
# "libvips-cpp.so: cannot open shared object file" at build time)
RUN npm install --force --no-save @img/sharp-linux-arm64 @img/sharp-libvips-linux-arm64
COPY . .
# Build a fresh SQLite database with full schema + sample data so Next.js
# static generation can query it at build time. (At runtime a mounted
# volume overrides this built-in default database.)
RUN mkdir -p data public/uploads \
 && npx drizzle-kit push \
 && npx tsx scripts/setup-all-tables.ts \
 && npx tsx scripts/setup-claims.ts \
 && npx tsx scripts/setup-analytics.ts \
 && npx tsx scripts/setup-subscribers.ts \
 && npx tsx scripts/setup-web-vitals.ts \
 && npx tsx scripts/setup-claim-reconfirmation.ts \
 && npx tsx scripts/setup-fts.ts \
 && npx tsx scripts/seed.ts \
 && npx tsx scripts/seed-message-templates.ts \
 && npx tsx scripts/seed-forum-categories.ts \
 && npx tsx scripts/seed-admin-settings.ts
# Public build-time feature flags. Next.js inlines NEXT_PUBLIC_* vars during
# `next build`, so they MUST be set before npm run build (env_file on the
# compose service is runtime-only and does not reach the builder).
ARG NEXT_PUBLIC_CHARACTER_ENABLED=0
ENV NEXT_PUBLIC_CHARACTER_ENABLED=${NEXT_PUBLIC_CHARACTER_ENABLED}
RUN npm run build

# Production image
FROM base AS runner
WORKDIR /app

ENV NODE_ENV=production

RUN groupadd --system --gid 1001 nodejs
RUN useradd --system --uid 1001 nextjs

COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static
COPY --from=builder --chown=nextjs:nodejs /app/VERSION ./VERSION

# Copy SQLite database (built-in default; volume mount can override)
RUN mkdir -p /app/data && chown -R nextjs:nodejs /app/data
COPY --from=builder --chown=nextjs:nodejs /app/data/oidk.db /app/data/oidk.db

# Save pre-generated uploads for seeding into the named volume on startup.
# This ensures new article/event/category images reach the volume without
# rsync ever touching user-uploaded files.
COPY --from=builder --chown=nextjs:nodejs /app/public/uploads /app/uploads-seed

# Create uploads mount point with correct ownership (Docker initializes
# new named volumes with this ownership)
RUN mkdir -p /app/public/uploads && chown -R nextjs:nodejs /app/public/uploads

# Entrypoint seeds pre-generated images then starts the server
COPY --chown=nextjs:nodejs docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

USER nextjs

EXPOSE 3000

ENV PORT=3000
ENV HOSTNAME="0.0.0.0"
ENV DATABASE_URL="/app/data/oidk.db"

CMD ["/app/docker-entrypoint.sh"]
