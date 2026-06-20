#!/bin/bash
# ============================================================================
# UAT (User Acceptance Test) — Ondernemen in de Kempen
# Draai dit na elke wijziging om te verifiëren dat alles werkt.
# Usage: ./scripts/uat.sh
# ============================================================================

RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'
BOLD='\033[1m'

PASS=0
FAIL=0
WARN=0

pass() { echo -e "  ${GREEN}✓${NC} $1"; PASS=$((PASS + 1)); }
fail() { echo -e "  ${RED}✗${NC} $1"; FAIL=$((FAIL + 1)); }
warn() { echo -e "  ${YELLOW}!${NC} $1"; WARN=$((WARN + 1)); }

echo ""
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo -e "${BOLD} UAT — Ondernemen in de Kempen${NC}"
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
echo ""

# ---- 1. Lint check ----
echo -e "${BOLD}[1/6] Biome lint${NC}"
if npx biome check . --max-diagnostics=0 2>/dev/null; then
  pass "Geen lint errors"
else
  fail "Lint errors gevonden — draai: npm run lint"
fi

# ---- 2. TypeScript type check ----
echo ""
echo -e "${BOLD}[2/6] TypeScript typecheck${NC}"
if npx tsc --noEmit 2>/dev/null; then
  pass "Geen type errors"
else
  fail "Type errors gevonden — draai: npx tsc --noEmit"
fi

# ---- 3. Vitest unit/integration tests ----
echo ""
echo -e "${BOLD}[3/6] Vitest tests${NC}"
TEST_OUTPUT=$(npx vitest run 2>&1)
TEST_EXIT=$?
if [ $TEST_EXIT -eq 0 ]; then
  TEST_SUMMARY=$(echo "$TEST_OUTPUT" | grep -E "Tests +[0-9]+" | tail -1 | sed 's/\x1b\[[0-9;]*m//g')
  pass "Tests groen${TEST_SUMMARY:+ — $TEST_SUMMARY}"
else
  fail "Tests gefaald — draai: npm test"
fi

# ---- 4. Build ----
echo ""
echo -e "${BOLD}[4/6] Next.js build${NC}"
BUILD_OUTPUT=$(npx next build 2>&1)
BUILD_EXIT=$?

if [ $BUILD_EXIT -ne 0 ]; then
  fail "Build failed (exit code $BUILD_EXIT)"
  echo "$BUILD_OUTPUT" | grep -A5 "error" | head -15
else
  pass "Build succesvol"

  # ---- 5. Page count validation ----
  echo ""
  echo -e "${BOLD}[5/6] Pagina validatie${NC}"

  # Check for key routes in build output (strip ANSI codes for matching)
  CLEAN_OUTPUT=$(echo "$BUILD_OUTPUT" | sed 's/\x1b\[[0-9;]*m//g')

  ROUTES_TO_CHECK=(
    "/bedrijvengids"
    "/kennisbank"
    "/de-kempen"
    "/aanmelden"
    "/contact"
    "/over-ons"
    "/privacy"
    "/admin/login"
    "/admin/aanmeldingen"
    "/admin/bedrijven"
    "/admin/bedrijven/nieuw"
  )

  for route in "${ROUTES_TO_CHECK[@]}"; do
    if echo "$CLEAN_OUTPUT" | grep -q "$route"; then
      pass "Route $route"
    else
      fail "Route $route NIET gevonden in build"
    fi
  done

  # Extract total static pages from "Generating static pages (N/N)"
  TOTAL_PAGES=$(echo "$CLEAN_OUTPUT" | grep "Generating static pages" | tail -1 | sed 's/.*(\([0-9]*\)\/\([0-9]*\)).*/\2/' || echo "0")

  if [ -n "$TOTAL_PAGES" ] && [ "$TOTAL_PAGES" -gt 300 ] 2>/dev/null; then
    pass "Statische pagina's: $TOTAL_PAGES (>300)"
  elif [ -n "$TOTAL_PAGES" ] && [ "$TOTAL_PAGES" -gt 0 ] 2>/dev/null; then
    warn "Statische pagina's: $TOTAL_PAGES (verwacht >300)"
  else
    warn "Kon aantal statische pagina's niet bepalen"
  fi
fi

# ---- 6. Database integrity ----
echo ""
echo -e "${BOLD}[6/6] Database checks${NC}"

DB_PATH="./data/oidk.db"
if [ -f "$DB_PATH" ]; then
  pass "Database bestand bestaat"

  TABLES=$(sqlite3 "$DB_PATH" ".tables" 2>/dev/null || echo "")
  for table in businesses categories tags articles subscribers admin_users admin_sessions; do
    if echo "$TABLES" | grep -q "$table"; then
      pass "Tabel '$table'"
    else
      fail "Tabel '$table' NIET gevonden"
    fi
  done

  BIZ_COUNT=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM businesses WHERE status='active'" 2>/dev/null || echo "0")
  if [ "$BIZ_COUNT" -gt 200 ] 2>/dev/null; then
    pass "Actieve bedrijven: $BIZ_COUNT (>200)"
  else
    warn "Actieve bedrijven: $BIZ_COUNT (verwacht >200)"
  fi

  ADMIN_COUNT=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM admin_users" 2>/dev/null || echo "0")
  if [ "$ADMIN_COUNT" -gt 0 ] 2>/dev/null; then
    pass "Admin user aanwezig"
  else
    fail "Geen admin user — draai: npm run db:setup-admin"
  fi

  FTS_EXISTS=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM sqlite_master WHERE name='businesses_fts'" 2>/dev/null || echo "0")
  if [ "$FTS_EXISTS" -gt 0 ] 2>/dev/null; then
    pass "FTS5 zoektabel"

    FTS_COUNT=$(sqlite3 "$DB_PATH" "SELECT COUNT(*) FROM businesses_fts" 2>/dev/null || echo "0")
    if [ "$FTS_COUNT" -gt 200 ] 2>/dev/null; then
      pass "FTS5 entries: $FTS_COUNT (>200, synced)"
    else
      warn "FTS5 entries: $FTS_COUNT (verwacht >200)"
    fi
  else
    warn "FTS5 zoektabel niet gevonden — draai: npm run db:fts"
  fi

  # Check notification module
  if [ -f "src/lib/notifications.ts" ] && grep -q "notifyNewRegistration" src/lib/notifications.ts 2>/dev/null; then
    pass "Notificatie module aanwezig"
  else
    warn "Notificatie module niet gevonden"
  fi

  # Check delete action exists
  if grep -q "deleteBusinessAction" src/app/admin/\(dashboard\)/bedrijven/\[id\]/bewerken/actions.ts 2>/dev/null; then
    pass "Delete business action aanwezig"
  else
    warn "Delete business action niet gevonden"
  fi
else
  fail "Database niet gevonden op $DB_PATH"
fi

# ---- Summary ----
echo ""
echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
TOTAL=$((PASS + FAIL + WARN))
echo -e "${BOLD} Resultaat:${NC} ${GREEN}${PASS} pass${NC}, ${RED}${FAIL} fail${NC}, ${YELLOW}${WARN} warn${NC} (${TOTAL} checks)"

if [ "$FAIL" -gt 0 ]; then
  echo -e " ${RED}UAT GEFAALD${NC} — fix de fouten hierboven"
  echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  exit 1
else
  echo -e " ${GREEN}UAT GESLAAGD${NC}"
  echo -e "${BOLD}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"
  exit 0
fi
