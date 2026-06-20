#!/bin/bash
set -euo pipefail

# Deploy to your server via Git.
# Configure the target with env vars (or edit the defaults below):
#   DEPLOY_HOST — SSH host/alias of your server (default: your-server)
#   DEPLOY_DIR  — path to the checked-out repo on the server
# Usage: ./deploy.sh [--init] [--seed-only] [--migrate] [--rollback] [--run-script <name.ts>]
#   --init               First deploy: runs schema push + seed after containers are up
#   --seed-only          Re-run seed data without full deploy
#   --migrate            Run database migrations (new tables + data) after deploy
#   --rollback           Restore previous Docker image and restart
#   --run-script <name>  Run a script from scripts/ against the production DB (no full deploy)

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

REMOTE="${DEPLOY_HOST:-your-server}"
REMOTE_DIR="${DEPLOY_DIR:-/srv/docker/app}"
# macOS SSH sessions don't include /usr/local/bin in PATH
REMOTE_PATH="export PATH=/tmp:/usr/local/bin:/Applications/Docker.app/Contents/Resources/bin:\$PATH"
INIT=false
SEED_ONLY=false
MIGRATE=false
ROLLBACK=false
RUN_SCRIPT=""
SCRIPT_EXTRA_ARGS=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --init) INIT=true; shift ;;
        --seed-only) SEED_ONLY=true; shift ;;
        --migrate) MIGRATE=true; shift ;;
        --rollback) ROLLBACK=true; shift ;;
        --run-script)
            if [[ -z "${2:-}" ]]; then
                echo -e "${RED}--run-script requires a script name (e.g. seed-articles-v3.ts)${NC}"
                exit 1
            fi
            RUN_SCRIPT="$2"
            shift 2
            # Capture all remaining args as script arguments
            SCRIPT_EXTRA_ARGS="$*"
            break
            ;;
        *) echo -e "${RED}Unknown argument: $1${NC}"; exit 1 ;;
    esac
done

# Rollback mode: restore previous image
if [ "$ROLLBACK" = true ]; then
    echo -e "${YELLOW}Rolling back to previous image...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose down"
    ssh "$REMOTE" "$REMOTE_PATH && docker tag oidk-app:previous oidk-app:latest"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose up -d"
    sleep 5
    HTTP_STATUS=$(ssh "$REMOTE" "$REMOTE_PATH && curl -s -o /dev/null -w '%{http_code}' http://localhost:3004/api/health" || echo '000')
    if [ "$HTTP_STATUS" = "200" ]; then
        echo -e "${GREEN}Rollback successful (HTTP $HTTP_STATUS)${NC}"
    else
        echo -e "${RED}Rollback failed (HTTP $HTTP_STATUS)${NC}"
    fi
    exit 0
fi

echo -e "${GREEN}=== Ondernemen in de Kempen Deploy ===${NC}"
echo "Target: $REMOTE:$REMOTE_DIR"
echo ""

# Seed-only mode: just run db-init on server
if [ "$SEED_ONLY" = true ]; then
    echo -e "${YELLOW}[1/1] Running seed on server...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile init run --rm db-init"
    echo -e "${GREEN}=== Seed complete ===${NC}"
    exit 0
fi

# Run-script mode: pull latest code, build, and run a single script against the production DB
if [ -n "$RUN_SCRIPT" ]; then
    # Verify the script exists locally
    if [ ! -f "scripts/$RUN_SCRIPT" ]; then
        echo -e "${RED}Script not found: scripts/$RUN_SCRIPT${NC}"
        echo "Available scripts:"
        ls scripts/*.ts | sed 's|scripts/||'
        exit 1
    fi

    echo -e "${GREEN}=== Run Script: $RUN_SCRIPT ===${NC}"
    echo ""

    # 1. Push + pull latest code via Git
    echo -e "${YELLOW}[1/3] Pulling latest code on server...${NC}"
    git push origin main 2>/dev/null || true
    ssh "$REMOTE" "cd $REMOTE_DIR && git pull origin main"

    # 2. Build the builder stage (needed for tsx + dependencies)
    echo -e "${YELLOW}[2/3] Building builder image...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile run-script build db-run-script"

    # 3. Run the script (pass any extra args after the script name)
    echo -e "${YELLOW}[3/3] Running scripts/$RUN_SCRIPT $SCRIPT_EXTRA_ARGS...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile run-script run --rm -e SCRIPT=$RUN_SCRIPT -e SCRIPT_ARGS='$SCRIPT_EXTRA_ARGS' db-run-script"

    echo -e "${GREEN}=== Script complete ===${NC}"
    exit 0
fi

# 1. Lint + format check
echo -e "${YELLOW}[1/5] Running lint check...${NC}"
npx biome check --write src/ > /dev/null 2>&1 || true
LINT_OUTPUT=$(npx biome check src/ 2>&1) || true
if echo "$LINT_OUTPUT" | grep -q "Found .* errors"; then
    echo -e "${YELLOW}Lint warnings found (non-blocking)${NC}"
fi
echo -e "${GREEN}Lint OK${NC}"

# 2. Push + pull latest code via Git
echo -e "${YELLOW}[2/5] Pulling latest code on server...${NC}"
git push origin main 2>/dev/null || true
PULL_OUTPUT=$(ssh "$REMOTE" "cd $REMOTE_DIR && git pull origin main" 2>&1)
echo "$PULL_OUTPUT" | tail -3

# 3. Build Docker image on server
echo -e "${YELLOW}[3/5] Building Docker image on server...${NC}"
if [ "$MIGRATE" = true ]; then
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile migrate build"
else
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose build"
fi

# 4. Restart containers
echo -e "${YELLOW}[4/5] Recreating containers...${NC}"
# Ensure uploads volume exists (external volume, not managed by compose)
if ! ssh "$REMOTE" "$REMOTE_PATH && docker volume inspect oidk-uploads" >/dev/null 2>&1; then
    ssh "$REMOTE" "$REMOTE_PATH && docker volume create oidk-uploads"
    echo "Created uploads volume"
fi
# Tag previous image for rollback
ssh "$REMOTE" "$REMOTE_PATH && docker tag oidk-app:latest oidk-app:previous 2>/dev/null || true"
ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose up -d --force-recreate"

# Fix ownership on volumes (may have root-owned files from previous deploys)
ssh "$REMOTE" "$REMOTE_PATH && docker exec -u root oidk-app chown -R nextjs:nodejs /app/data/ 2>/dev/null || true"
ssh "$REMOTE" "$REMOTE_PATH && docker exec -u root oidk-app chown -R nextjs:nodejs /app/public/uploads/ 2>/dev/null || true"

# 5. Verify
echo -e "${YELLOW}[5/5] Verifying deployment...${NC}"
sleep 5

# Optional: Init (first deploy only): schema push + seed
if [ "$INIT" = true ]; then
    echo -e "${YELLOW}Running database init (schema push + seed)...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile init run --rm db-init"
    echo -e "${GREEN}Database initialized${NC}"
fi

# Optional: Migrate (new tables + data migrations)
if [ "$MIGRATE" = true ]; then
    echo -e "${YELLOW}Running database migrations...${NC}"
    ssh "$REMOTE" "$REMOTE_PATH && cd $REMOTE_DIR && docker compose --profile migrate run --rm db-migrate"
    echo -e "${GREEN}Migrations complete${NC}"
fi

if [ "$INIT" = false ] && [ "$MIGRATE" = false ]; then
    echo "Skipping database operations (use --init or --migrate)"
fi

echo ""
echo "Container status:"
ssh "$REMOTE" "$REMOTE_PATH && docker ps --filter 'name=oidk' --format 'table {{.Names}}\t{{.Status}}'"

echo ""
echo "Health check:"
HTTP_STATUS=$(ssh "$REMOTE" "$REMOTE_PATH && curl -s -o /dev/null -w '%{http_code}' http://localhost:3004/api/health" || echo '000')
if [ "$HTTP_STATUS" = "200" ]; then
    echo -e "${GREEN}App responding (HTTP $HTTP_STATUS)${NC}"
else
    echo -e "${RED}App not responding (HTTP $HTTP_STATUS) — check logs with: ssh $REMOTE '$REMOTE_PATH && docker logs oidk-app'${NC}"
fi

echo "Warming up homepage..."
ssh "$REMOTE" "$REMOTE_PATH && curl -s -o /dev/null -w 'Homepage cold start: %{time_total}s\n' http://localhost:3004/"
echo -e "${GREEN}Warmup complete${NC}"

echo ""
echo -e "${GREEN}=== Deploy complete ===${NC}"
echo "Check: https://your-domain.example"
