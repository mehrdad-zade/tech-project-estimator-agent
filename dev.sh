#!/usr/bin/env bash
# dev.sh — install, verify build, then start both dev servers
# Usage:
#   ./dev.sh              — full check (install + build verify + dev servers)
#   ./dev.sh --skip-build — skip production build check (faster restart)
#
# Requirements: backend/.env must exist with real API keys
# Backend:  http://localhost:3001
# Frontend: http://localhost:5173

set -e

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
SKIP_BUILD=false
for arg in "$@"; do [[ "$arg" == "--skip-build" ]] && SKIP_BUILD=true; done

# ── 1. Verify .env ────────────────────────────────────────────────────────────
if [ ! -f "$ROOT/backend/.env" ]; then
  echo "ERROR: backend/.env not found. Copy and fill in backend/.env.example first."
  echo "  cp backend/.env.example backend/.env"
  exit 1
fi

# ── 2. Install / sync dependencies ───────────────────────────────────────────
echo ""
echo "▶ Installing dependencies..."
npm install --prefix "$ROOT"

# Explicitly install the rollup Linux native binaries that the lockfile
# (generated on Windows) doesn't include — mirrors what CI does.
echo "▶ Ensuring rollup Linux native binaries are present..."
npm install --no-save \
  @rollup/rollup-linux-x64-gnu \
  @rollup/rollup-linux-x64-musl \
  --prefix "$ROOT" 2>/dev/null || true

# ── 3. Production build verification (mirrors CI exactly) ────────────────────
if [ "$SKIP_BUILD" = false ]; then
  echo ""
  echo "▶ Running production build to verify before committing..."
  npm run build --prefix "$ROOT"
  echo "✓ Production build passed."
else
  echo ""
  echo "⚠ Skipping production build check (--skip-build)."
fi

# ── 4. Kill any leftover node processes ──────────────────────────────────────
echo ""
echo "▶ Clearing ports 3001 and 5173..."
if command -v taskkill &>/dev/null; then
  taskkill //F //IM node.exe //T 2>/dev/null || true
else
  for PORT in 3001 5173; do
    PID=$(lsof -ti tcp:$PORT 2>/dev/null) && [ -n "$PID" ] && kill -9 $PID 2>/dev/null || true
  done
fi
sleep 1

# ── 5. Start dev servers ──────────────────────────────────────────────────────
TS_NODE_DEV="$ROOT/node_modules/.bin/ts-node-dev"
VITE="$ROOT/node_modules/.bin/vite"

echo ""
echo "▶ Starting backend on http://localhost:3001 ..."
(cd "$ROOT/backend" && "$TS_NODE_DEV" --respawn --transpile-only src/index.ts) &
BACKEND_PID=$!

echo -n "  Waiting for backend"
for i in $(seq 1 30); do
  if curl -s http://localhost:3001/api/health > /dev/null 2>&1; then
    echo " ready!"
    break
  fi
  echo -n "."
  sleep 0.5
done

echo ""
echo "▶ Starting frontend on http://localhost:5173 ..."
(cd "$ROOT/frontend" && "$VITE") &
FRONTEND_PID=$!

echo ""
echo "========================================="
echo "  Backend:  http://localhost:3001"
echo "  Frontend: http://localhost:5173"
echo "========================================="
echo "Press Ctrl+C to stop both servers."
echo ""

trap "echo ''; echo 'Stopping...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit 0" INT TERM
wait
