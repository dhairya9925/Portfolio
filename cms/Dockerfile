# syntax=docker/dockerfile:1

# --- Stage 1: Install dependencies (Debian slim for prebuilt sharp + better-sqlite3) ---
FROM node:22-slim AS deps
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

# --- Stage 2: Build Strapi TS + Admin panel ---
FROM node:22-slim AS builder
WORKDIR /app

ENV NODE_ENV=production

COPY --from=deps /app/node_modules ./node_modules
COPY . .

RUN npm run build && npm prune --omit=dev

# --- Stage 3: Minimal production runtime ---
FROM node:22-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=1337

COPY --from=builder --chown=node:node /app/node_modules ./node_modules
COPY --from=builder --chown=node:node /app/dist ./dist
COPY --from=builder --chown=node:node /app/config ./config
COPY --from=builder --chown=node:node /app/database ./database
COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/package.json ./package.json
COPY --from=builder --chown=node:node /app/favicon.png ./favicon.png

RUN mkdir -p /app/.tmp /app/public/uploads && chown -R node:node /app/.tmp /app/public/uploads

USER node

EXPOSE 1337

HEALTHCHECK --interval=30s --timeout=5s --start-period=45s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 1337) + '/_health').then(r => process.exit(r.ok || r.status === 204 ? 0 : 1)).catch(() => process.exit(1))"

CMD ["npm", "run", "start"]

