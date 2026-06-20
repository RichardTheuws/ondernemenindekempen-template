#!/bin/sh
set -e

# Seed pre-generated images into the uploads volume.
# Uses cp -rn (no-clobber) so user-uploaded files are NEVER overwritten.
# This runs on every container start to ensure new pre-generated images
# (articles, events, categories, etc.) are added to the volume.
if [ -d /app/uploads-seed ] && [ "$(ls -A /app/uploads-seed 2>/dev/null)" ]; then
  echo "Seeding pre-generated images into uploads volume..."
  cp -rn /app/uploads-seed/. /app/public/uploads/ 2>/dev/null || true
  # Force-refresh first-party asset folders that are never user-uploaded.
  # These contain curated brand/logo files that need to be updated on each deploy.
  if [ -d /app/uploads-seed/ai-logos ]; then
    mkdir -p /app/public/uploads/ai-logos
    cp -rf /app/uploads-seed/ai-logos/. /app/public/uploads/ai-logos/ 2>/dev/null || true
  fi
  echo "Seed complete."
fi

exec node server.js
