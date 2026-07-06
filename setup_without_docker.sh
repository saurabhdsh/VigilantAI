#!/usr/bin/env bash
# VigilantAI — full local setup without Docker (SQLite + Vite dev server).
#
# Usage:
#   ./setup_without_docker.sh           # install deps, env files, seed DB
#   ./setup_without_docker.sh --test    # setup + run backend tests
#   ./setup_without_docker.sh --start   # setup + start API + frontend dev servers
#
# Prerequisites: Python 3.11+, Node.js 18+, npm

set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
BACKEND="$ROOT/backend"
FRONTEND="$ROOT/frontend"
VENV="$BACKEND/.venv"

RUN_TESTS=false
START_SERVERS=false

for arg in "$@"; do
  case "$arg" in
    --test) RUN_TESTS=true ;;
    --start) START_SERVERS=true ;;
    -h|--help)
      sed -n '2,8p' "$0"
      exit 0
      ;;
    *)
      echo "Unknown option: $arg (try --help)" >&2
      exit 1
      ;;
  esac
done

log()  { printf '\033[1;34m==>\033[0m %s\n' "$*"; }
ok()   { printf '\033[1;32m✓\033[0m %s\n' "$*"; }
warn() { printf '\033[1;33m!\033[0m %s\n' "$*"; }
die()  { printf '\033[1;31mERROR:\033[0m %s\n' "$*" >&2; exit 1; }

pick_python() {
  local cmd version major minor
  for cmd in python3.11 python3.12 python3.13 python3; do
    if command -v "$cmd" >/dev/null 2>&1; then
      version="$("$cmd" -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')"
      major="${version%%.*}"
      minor="${version#*.}"
      if [[ "$major" -eq 3 && "$minor" -ge 11 ]]; then
        echo "$cmd"
        return 0
      fi
    fi
  done
  return 1
}

require_cmd() {
  command -v "$1" >/dev/null 2>&1 || die "Missing required command: $1"
}

generate_secret_key() {
  if command -v openssl >/dev/null 2>&1; then
    openssl rand -hex 32
  else
    "$PYTHON" -c 'import secrets; print(secrets.token_hex(32))'
  fi
}

copy_env_if_missing() {
  local example="$1"
  local target="$2"
  if [[ -f "$target" ]]; then
    ok "Already exists: ${target#$ROOT/}"
    return
  fi
  if [[ ! -f "$example" ]]; then
    warn "No example env at ${example#$ROOT/}; skipping"
    return
  fi
  cp "$example" "$target"
  ok "Created ${target#$ROOT/} from example"
}

patch_env_secret() {
  local env_file="$1"
  if [[ ! -f "$env_file" ]]; then
    return
  fi
  if grep -q '^SECRET_KEY=replace-with-openssl-rand-hex-32' "$env_file" 2>/dev/null; then
    local key
    key="$(generate_secret_key)"
    if [[ "$(uname)" == "Darwin" ]]; then
      sed -i '' "s/^SECRET_KEY=.*/SECRET_KEY=${key}/" "$env_file"
    else
      sed -i "s/^SECRET_KEY=.*/SECRET_KEY=${key}/" "$env_file"
    fi
    ok "Generated SECRET_KEY in ${env_file#$ROOT/}"
  fi
}

log "VigilantAI local setup (no Docker)"
log "Repository: $ROOT"

require_cmd node
require_cmd npm

NODE_MAJOR="$(node -p 'process.versions.node.split(".")[0]')"
if [[ "$NODE_MAJOR" -lt 18 ]]; then
  die "Node.js 18+ required (found $(node -v))"
fi
ok "Node $(node -v)"

PYTHON="$(pick_python)" || die "Python 3.11+ required (install python3.11 or newer)"
ok "Python $("$PYTHON" --version)"

# --- Backend ---
log "Setting up backend"
mkdir -p "$BACKEND/data"

if [[ ! -d "$VENV" ]]; then
  log "Creating virtualenv at backend/.venv"
  "$PYTHON" -m venv "$VENV"
fi

# shellcheck source=/dev/null
source "$VENV/bin/activate"
PYTHON="$VENV/bin/python"
PIP="$VENV/bin/pip"

"$PIP" install --upgrade pip wheel setuptools -q
"$PIP" install -e "$BACKEND[dev]" -q
ok "Backend Python dependencies installed"

copy_env_if_missing "$BACKEND/.env.example" "$BACKEND/.env"
patch_env_secret "$BACKEND/.env"

export DATABASE_URL="${DATABASE_URL:-sqlite+aiosqlite:///./data/vigilant.db}"
export REDIS_URL="${REDIS_URL:-}"
export ENVIRONMENT="${ENVIRONMENT:-development}"

log "Seeding database (SQLite at backend/data/vigilant.db)"
(
  cd "$BACKEND"
  "$PYTHON" scripts/seed_data.py
)
ok "Database seeded"

if [[ "$RUN_TESTS" == true ]]; then
  log "Running backend tests"
  (cd "$BACKEND" && "$PYTHON" -m pytest tests/ -q)
  ok "Backend tests passed"
fi

# --- Frontend ---
log "Setting up frontend"
copy_env_if_missing "$FRONTEND/.env.example" "$FRONTEND/.env"

(
  cd "$FRONTEND"
  if [[ -f package-lock.json ]]; then
    npm ci
  else
    npm install
  fi
)
ok "Frontend npm dependencies installed"

# --- Optional checks ---
if command -v redis-cli >/dev/null 2>&1 && redis-cli ping >/dev/null 2>&1; then
  ok "Redis is running (optional — event worker can use it)"
else
  warn "Redis not running — OK for local dev (streams/worker optional). Start with: brew services start redis"
fi

if [[ -f "$HOME/.aws/credentials" ]] || [[ -n "${AWS_ACCESS_KEY_ID:-}" ]]; then
  ok "AWS credentials detected (Bedrock copilot available when BEDROCK_ENABLED=true in backend/.env)"
else
  warn "No AWS credentials — Bedrock copilot needs 'aws configure' or OPENAI_API_KEY in backend/.env"
fi

echo ""
ok "Setup complete"
echo ""
echo "Start the stack (two terminals):"
echo ""
echo "  Terminal 1 — API (SQLite, auto-seed, reload):"
echo "    cd backend && .venv/bin/python scripts/run_backend.py"
echo ""
echo "  Terminal 2 — Frontend (Vite dev server):"
echo "    cd frontend && npm run dev"
echo ""
echo "URLs:"
echo "  UI:   http://localhost:5173"
echo "  API:  http://localhost:8000/docs"
echo ""
echo "Login (seeded): admin@example.com / ChangeMe!Vigilant1"
echo ""
echo "Optional LLM (edit backend/.env):"
echo "  OPENAI_API_KEY=sk-...                    # OpenAI copilot"
echo "  BEDROCK_ENABLED=true                       # AWS Bedrock (uses ~/.aws)"
echo "  DEFAULT_LLM_PROVIDER=bedrock|openai"
echo ""

if [[ "$START_SERVERS" == true ]]; then
  log "Starting API and frontend dev servers (Ctrl+C stops both)"
  trap 'kill 0 2>/dev/null || true' EXIT INT TERM

  (
    cd "$BACKEND"
    exec "$PYTHON" scripts/run_backend.py
  ) &
  API_PID=$!

  sleep 2

  (
    cd "$FRONTEND"
    exec npm run dev
  ) &
  WEB_PID=$!

  ok "API pid=$API_PID  Frontend pid=$WEB_PID"
  wait
fi
