# ==============================================================================
# PORTFOLIO EDITORIAL DARK - PRODUCTION DOCKERFILE
# Single-container multi-stage build: Vite React + Strapi v5 CMS + Nginx (npm)
# ==============================================================================

# ── Base (Frontend - Alpine) ──────────────────────────────────────────────────
FROM node:22-alpine AS frontend-base
WORKDIR /app

# ── Stage 1: Frontend Dependencies & Build ────────────────────────────────────
FROM frontend-base AS frontend-builder

COPY package.json package-lock.json ./

# Network resilience for slow/unstable VPS connections
RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

RUN npm ci

COPY index.html vite.config.ts tsconfig.json tsconfig.app.json tsconfig.node.json postcss.config.js tailwind.config.ts components.json eslint.config.js ./
COPY public ./public
COPY src ./src

# Empty string uses the built-in same-origin nginx proxy inside this container
ARG VITE_STRAPI_URL=""
ENV VITE_STRAPI_URL=${VITE_STRAPI_URL}
ENV NODE_ENV=production

RUN npm run build

# ── CMS Base (Debian slim for prebuilt sharp + better-sqlite3) ────────────────
FROM node:22-slim AS cms-base
WORKDIR /app/cms

# ── Stage 2: CMS Full Dependencies (for build) ────────────────────────────────
FROM cms-base AS cms-deps

COPY cms/package.json cms/package-lock.json ./

RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

RUN npm ci

# ── Stage 3: CMS Production-Only Dependencies (for runtime) ───────────────────
FROM cms-base AS cms-prod-deps

COPY cms/package.json cms/package-lock.json ./

RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

RUN npm ci --omit=dev

# ── Stage 4: CMS Builder ──────────────────────────────────────────────────────
FROM cms-base AS cms-builder

COPY --from=cms-deps /app/cms/node_modules ./node_modules
COPY cms/ .

ENV NODE_ENV=production
ENV NODE_OPTIONS="--no-deprecation --max-old-space-size=4096"

RUN npm run build

# Strip any local env files or caches before copying to runner
RUN rm -rf .env .env.* .tmp .cache .strapi

# ── Stage 5: Runner (non-root single container: nginx + Strapi) ───────────────
FROM node:22-slim AS runner
WORKDIR /app

ARG PORT=8080
ENV NODE_ENV=production
ENV PORT=${PORT}
ENV HOST=127.0.0.1
ENV DATABASE_FILENAME=/app/cms/.tmp/data.db

# Install nginx (serves frontend + proxies Strapi routes on single PORT)
RUN apt-get update && \
    apt-get install -y --no-install-recommends nginx && \
    rm -rf /var/lib/apt/lists/*

# Copy built frontend static assets
COPY --from=frontend-builder --chown=node:node /app/dist /app/frontend

# Copy built Strapi CMS runtime files
COPY --from=cms-builder --chown=node:node /app/cms/dist /app/cms/dist
COPY --from=cms-builder --chown=node:node /app/cms/config /app/cms/config
COPY --from=cms-builder --chown=node:node /app/cms/database /app/cms/database
COPY --from=cms-builder --chown=node:node /app/cms/public /app/cms/public
COPY --from=cms-builder --chown=node:node /app/cms/package.json /app/cms/package.json
COPY --from=cms-builder --chown=node:node /app/cms/favicon.png /app/cms/favicon.png
COPY --from=cms-prod-deps --chown=node:node /app/cms/node_modules /app/cms/node_modules

# Copy nginx template & entrypoint
COPY --chown=node:node nginx.conf /etc/nginx/nginx.conf.template
COPY --chown=node:node docker-entrypoint.sh /app/docker-entrypoint.sh
RUN chmod +x /app/docker-entrypoint.sh

# Ensure persistent Strapi directories exist and are owned by non-root user
RUN mkdir -p /app/cms/.tmp /app/cms/public/uploads && \
    chown -R node:node /app/cms/.tmp /app/cms/public/uploads

USER node

EXPOSE ${PORT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "const p = process.env.PORT || 8080; Promise.all([fetch('http://127.0.0.1:' + p + '/healthz'), fetch('http://127.0.0.1:' + p + '/_health')]).then(([a, b]) => process.exit(a.ok && (b.ok || b.status === 204) ? 0 : 1)).catch(() => process.exit(1))"

CMD ["/app/docker-entrypoint.sh"]
