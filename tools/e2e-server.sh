#!/usr/bin/env bash
# Starts the production build on :3100 against the e2e Neon branch, never the shared dev data the live site uses.
# Calls are on in dry-run mode only: nothing is dialled. Usage: tools/e2e-server.sh  (then BASE_URL=http://localhost:3100 E2E_RESET=1 npx playwright test)
set -euo pipefail
cd "$(dirname "$0")/.."
get() { grep -m1 "^$1=" .env | cut -d= -f2-; }
E2E=$(get DATABASE_URL_E2E); E2E_U=$(get DATABASE_URL_E2E_UNPOOLED)
[ -n "$E2E" ] || { echo "DATABASE_URL_E2E is not set in .env" >&2; exit 1; }
exec env DATABASE_URL="$E2E" DATABASE_URL_UNPOOLED="$E2E_U" CALLS_ENABLED=1 CALL_DRY_RUN=1 NEXT_DIST_DIR=.next-t1 LLM_MODE=fixture pnpm start -p 3100
