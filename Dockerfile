# syntax=docker/dockerfile:1

# --- Stage 1: Build Vite frontend ---
FROM node:22-alpine AS builder
WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

# Passed at build time from .env.production / .env via docker-compose (empty = same-origin nginx proxy)
ARG VITE_STRAPI_URL=""
ENV VITE_STRAPI_URL=${VITE_STRAPI_URL}

RUN npm run build

# --- Stage 2: Minimal nginx runtime ---
FROM nginx:1.27-alpine AS runner

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1/healthz || exit 1

CMD ["nginx", "-g", "daemon off;"]

