# ==============================================================================
# PORTFOLIO EDITORIAL DARK - PRODUCTION DOCKERFILE
# Single-process multi-stage build for Next.js 16 + Payload CMS 3.x (npm)
# ==============================================================================

# ── Base ──────────────────────────────────────────────────────────────────────
FROM node:22-slim AS base
WORKDIR /app

# ── Stage 1: Full Dependencies (for build) ────────────────────────────────────
FROM base AS deps

COPY package.json package-lock.json* ./

RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

RUN npm ci --legacy-peer-deps

# ── Stage 2: Production-Only Dependencies (for runtime) ───────────────────────
FROM base AS prod-deps

COPY package.json package-lock.json* ./

RUN npm config set fetch-retries 5 && \
    npm config set fetch-retry-mintimeout 20000 && \
    npm config set fetch-retry-maxtimeout 120000

RUN npm ci --omit=dev --legacy-peer-deps

# ── Stage 3: Builder ──────────────────────────────────────────────────────────
FROM base AS builder

COPY --from=deps /app/node_modules ./node_modules
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NODE_ENV=production
ENV NODE_OPTIONS="--no-deprecation --max-old-space-size=4096"

RUN npm run build

# Strip Next.js build cache and any local env files before copying to runner
RUN rm -rf .next/cache .env .env.* data/* media/*

# ── Stage 4: Runner ───────────────────────────────────────────────────────────
FROM base AS runner

ARG PORT=3000
ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=${PORT}
ENV HOSTNAME="0.0.0.0"

# Copy runtime files owned by existing non-root node user (UID 1000)
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next ./.next
COPY --from=prod-deps --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/next.config.ts ./next.config.ts
COPY --from=builder --chown=node:node /app/src ./src
COPY --from=builder --chown=node:node /app/tsconfig.json ./tsconfig.json

RUN mkdir -p /app/.next/cache/images /app/data /app/media && \
    chown -R node:node /app/.next/cache /app/data /app/media

USER node

EXPOSE ${PORT}

HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 3000) + '/api/health').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]
