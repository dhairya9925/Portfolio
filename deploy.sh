#!/usr/bin/env bash
set -euo pipefail

# Always run from the repo directory where this script lives
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# 1. Select environment file (.env.production preferred, fallback to .env)
if [[ -n "${ENV_FILE:-}" ]]; then
  if [[ ! -f "$ENV_FILE" ]]; then
    echo "ERROR: Specified ENV_FILE '$ENV_FILE' not found." >&2
    exit 1
  fi
elif [[ -f ".env.production" ]]; then
  ENV_FILE=".env.production"
elif [[ -f ".env" ]]; then
  ENV_FILE=".env"
else
  echo "ERROR: Neither .env.production nor .env found in $SCRIPT_DIR." >&2
  echo "Copy .env.example to .env.production and fill in all credentials first." >&2
  exit 1
fi
export ENV_FILE
echo "Using environment file: $ENV_FILE"

# 2. Validate required Strapi credential keys exist & are non-empty (never prints values)
REQUIRED_KEYS=(
  APP_KEYS
  API_TOKEN_SALT
  ADMIN_JWT_SECRET
  TRANSFER_TOKEN_SALT
  JWT_SECRET
  ENCRYPTION_KEY
)

missing_keys=()
for key in "${REQUIRED_KEYS[@]}"; do
  value="$(grep -E "^${key}=" "$ENV_FILE" | tail -n 1 | cut -d '=' -f2- || true)"
  # Strip surrounding quotes and whitespace
  value="$(printf '%s' "$value" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//' -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//")"
  if [[ -z "$value" || "$value" == *"toBeModified"* || "$value" == *"tobemodified"* || "$value" == *"REPLACE_ME"* ]]; then
    missing_keys+=("$key")
  fi
done

if (( ${#missing_keys[@]} > 0 )); then
  echo "ERROR: Missing or placeholder credentials in $ENV_FILE: ${missing_keys[*]}" >&2
  echo "Generate secure random secrets before deploying (e.g. openssl rand -base64 32)." >&2
  exit 1
fi

# 3. Verify Docker & Compose are available
if ! command -v docker >/dev/null 2>&1; then
  echo "ERROR: Docker is not installed or not in PATH." >&2
  exit 1
fi
if ! docker compose version >/dev/null 2>&1; then
  echo "ERROR: Docker Compose v2 plugin is not available." >&2
  exit 1
fi

# 4. Pull latest code (fast-forward only to prevent accidental merge commits)
if [[ "${SKIP_GIT_PULL:-false}" != "true" ]]; then
  BRANCH="${DEPLOY_BRANCH:-$(git rev-parse --abbrev-ref HEAD)}"
  echo "Pulling latest changes from origin/$BRANCH..."
  git fetch origin "$BRANCH"
  git pull --ff-only origin "$BRANCH"
else
  echo "SKIP_GIT_PULL=true — skipping git pull."
fi

# 5. Ensure persistent data directories exist for Strapi SQLite DB and uploads
mkdir -p cms/.tmp cms/public/uploads
if [[ "$(id -u)" -eq 0 ]]; then
  chown -R 1000:1000 cms/.tmp cms/public/uploads
fi

# 6. Build and deploy optimized containers
echo "Building and starting containers..."
docker compose --env-file "$ENV_FILE" up -d --build --remove-orphans

# 7. Clean up old dangling images
echo "Pruning dangling Docker images..."
docker image prune -f >/dev/null || true

# 8. Show status
echo ""
echo "Deployment complete!"
docker compose --env-file "$ENV_FILE" ps

FRONTEND_PORT_VAL="$(grep -E '^FRONTEND_PORT=' "$ENV_FILE" | tail -n 1 | cut -d '=' -f2- | tr -d '\"' | tr -d "'" || true)"
FRONTEND_PORT_VAL="${FRONTEND_PORT_VAL:-8080}"
echo ""
echo "Frontend:     http://localhost:${FRONTEND_PORT_VAL}"
echo "Strapi Admin: http://localhost:${FRONTEND_PORT_VAL}/admin"

