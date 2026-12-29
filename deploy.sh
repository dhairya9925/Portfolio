#!/bin/sh

set -eu

APP_NAME="portfolio-editorial"
CONTAINER_NAME="portfolio-container"
PORT=3000
TEMP_NAME="${CONTAINER_NAME}-candidate"
HEALTH_RETRIES=30
HEALTH_DELAY=3
HEALTH_PATH="/api/health"

# Always run from the project directory where this script lives
SCRIPT_DIR="$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)"
cd "$SCRIPT_DIR"

# Parse arguments: supports `-b <branch>` / `--branch <branch>` and optional `[env-file]`
BRANCH=""
ENV_FILE=""
while [ $# -gt 0 ]; do
  case "$1" in
    -b|--branch)
      if [ $# -lt 2 ] || [ -z "${2:-}" ]; then
        echo "❌ Error: Option $1 requires a branch name."
        echo "Usage: sh deploy.sh [-b <branch>] [env-file]"
        exit 1
      fi
      BRANCH="$2"
      shift 2
      ;;
    -h|--help)
      echo "Usage: sh deploy.sh [-b <branch>] [env-file]"
      exit 0
      ;;
    *)
      if [ -z "$ENV_FILE" ]; then
        ENV_FILE="$1"
      else
        echo "❌ Error: Unexpected argument '$1'."
        echo "Usage: sh deploy.sh [-b <branch>] [env-file]"
        exit 1
      fi
      shift
      ;;
  esac
done

echo "🚀 Starting zero-downtime deployment for Portfolio..."

# Step 1: Pull latest code
if [ "${SKIP_GIT_PULL:-false}" != "true" ]; then
  if [ -z "$BRANCH" ]; then
    BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "next-payload")"
  fi
  echo "📥 Pulling latest code from origin/${BRANCH}..."
  git fetch origin "$BRANCH"
  CURRENT_BRANCH="$(git rev-parse --abbrev-ref HEAD 2>/dev/null || echo "")"
  if [ "$CURRENT_BRANCH" != "$BRANCH" ]; then
    if git show-ref --verify --quiet "refs/heads/${BRANCH}"; then
      git checkout "$BRANCH"
    else
      git checkout -b "$BRANCH" "origin/${BRANCH}"
    fi
  fi
  git pull --ff-only origin "$BRANCH"
else
  echo "⏭️ SKIP_GIT_PULL=true — skipping git pull."
fi

# Step 2: Select environment file (positional arg, .env.production, or .env)
if [ -n "$ENV_FILE" ] && [ -f "$ENV_FILE" ]; then
  echo "📋 Using specified environment file: $ENV_FILE"
elif [ -f .env.production ]; then
  ENV_FILE=".env.production"
  echo "📋 Using environment file: $ENV_FILE"
elif [ -f .env ]; then
  ENV_FILE=".env"
  echo "📋 Using environment file: $ENV_FILE"
else
  echo "❌ Error: Environment file (.env.production or .env) not found!"
  exit 1
fi

# Safely load env vars without executing ENV_FILE as shell code
# (handles unquoted values with spaces/angle brackets like EMAIL_FROM)
CR="$(printf '\r')"
while IFS= read -r line || [ -n "$line" ]; do
  line="${line%"$CR"}"
  case "$line" in
    ''|\#*) continue ;;
  esac
  line="${line#export }"
  case "$line" in
    *=*) ;;
    *) continue ;;
  esac
  key="${line%%=*}"
  val="${line#*=}"
  key="$(printf '%s' "$key" | sed -e 's/^[[:space:]]*//' -e 's/[[:space:]]*$//')"
  case "$key" in
    ''|*[!A-Za-z0-9_]*) continue ;;
  esac
  case "$val" in
    \"*\") val="${val#\"}"; val="${val%\"}" ;;
    \'*\') val="${val#\'}"; val="${val%\'}" ;;
  esac
  export "${key}=${val}"
done < "$ENV_FILE"

# Validate required Payload secret exists and is not a placeholder (never prints value)
PAYLOAD_VAL="$(printenv PAYLOAD_SECRET 2>/dev/null || true)"
case "$PAYLOAD_VAL" in
  ''|*REPLACE_ME*|*tobemodified*|*toBeModified*)
    echo "❌ Error: Missing or placeholder PAYLOAD_SECRET in ${ENV_FILE}."
    echo "Generate a secure random secret first (e.g. openssl rand -base64 32)."
    exit 1
    ;;
esac

PORT="${PORT:-3000}"
case "$PORT" in
  ''|*[!0-9]*)
    echo "❌ Error: Invalid PORT value '$PORT' in $ENV_FILE"
    exit 1
    ;;
esac
if [ "$PORT" -lt 55535 ]; then
  TEMP_PORT=$((PORT + 10000))
else
  TEMP_PORT=$((PORT - 10000))
fi
echo "🔌 Using port: ${PORT} (candidate health-check port: ${TEMP_PORT})"

# Ensure persistent SQLite and media directories exist
mkdir -p "$SCRIPT_DIR/data" "$SCRIPT_DIR/media"

# Step 3: Build candidate Docker image (live container stays running, no downtime yet)
echo "🏗️ Building candidate Docker image (live container still running)..."
docker build \
  --network=host \
  --add-host=host.docker.internal:host-gateway \
  --build-arg PORT="${PORT}" \
  -t "${APP_NAME}:candidate" .

# Step 4: Run candidate container on temporary port with an isolated SQLite copy
echo "🧪 Starting candidate container on temporary port ${TEMP_PORT} for health check..."
CANDIDATE_DB_DIR="$(mktemp -d /tmp/portfolio-candidate-db.XXXXXX)"
cleanup_candidate() {
  docker rm -f "$TEMP_NAME" 2>/dev/null || true
  rm -rf "$CANDIDATE_DB_DIR" 2>/dev/null || true
}
trap cleanup_candidate EXIT INT TERM

if [ -f "$SCRIPT_DIR/data/portfolio.db" ]; then
  cp "$SCRIPT_DIR/data/portfolio.db" "$CANDIDATE_DB_DIR/portfolio.db"
fi

docker rm -f "$TEMP_NAME" 2>/dev/null || true
docker run -d \
  --name "$TEMP_NAME" \
  -p "127.0.0.1:${TEMP_PORT}:${PORT}" \
  --add-host=host.docker.internal:host-gateway \
  --env-file "$ENV_FILE" \
  -e "PORT=${PORT}" \
  -e "DATABASE_URI=file:/app/data/portfolio.db" \
  -v "${CANDIDATE_DB_DIR}:/app/data" \
  -v "${SCRIPT_DIR}/media:/app/media:ro" \
  "${APP_NAME}:candidate"

# Step 5: Health check polling loop
echo "🏥 Waiting for candidate container health check (${HEALTH_PATH})..."
HEALTHY=false
i=1
while [ "$i" -le "$HEALTH_RETRIES" ]; do
  if curl -fs "http://127.0.0.1:${TEMP_PORT}${HEALTH_PATH}" > /dev/null; then
    HEALTHY=true
    echo "✅ Candidate container healthy after ${i} check(s)."
    break
  fi
  echo "⏳ Not ready yet (attempt ${i}/${HEALTH_RETRIES})..."
  sleep "$HEALTH_DELAY"
  i=$((i + 1))
done

if [ "$HEALTHY" != "true" ]; then
  echo "❌ Candidate image failed health check. Aborting deployment. Live container remains untouched."
  docker logs --tail 50 "$TEMP_NAME" 2>/dev/null || true
  cleanup_candidate
  trap - EXIT INT TERM
  exit 1
fi

# Step 6: Clean candidate container & swap live container
echo "🔄 Candidate is healthy. Swapping live container..."
cleanup_candidate
trap - EXIT INT TERM
docker tag "${APP_NAME}:candidate" "${APP_NAME}:latest"

echo "🛑 Removing old container..."
docker rm -f "$CONTAINER_NAME" 2>/dev/null || true

echo "▶️ Starting new container..."
docker run -d \
  --name "$CONTAINER_NAME" \
  -p "${PORT}:${PORT}" \
  --add-host=host.docker.internal:host-gateway \
  --env-file "$ENV_FILE" \
  -e "PORT=${PORT}" \
  -e "DATABASE_URI=file:/app/data/portfolio.db" \
  -v "${SCRIPT_DIR}/data:/app/data" \
  -v "${SCRIPT_DIR}/media:/app/media" \
  --restart unless-stopped \
  "${APP_NAME}:latest"

# Clean up dangling build layers/images to avoid filling VPS disk
docker image prune -f >/dev/null 2>&1 || true

echo "✅ Zero-downtime deployment completed successfully!"
echo "🌐 Portfolio:     http://localhost:${PORT}"
echo "🛠️  Payload Admin: http://localhost:${PORT}/admin"
