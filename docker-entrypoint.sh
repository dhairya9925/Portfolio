#!/bin/sh
set -eu

PORT="${PORT:-8080}"
STRAPI_PORT=1337

# Inject runtime PORT into nginx config
sed "s/__PORT__/${PORT}/g" /etc/nginx/nginx.conf.template > /tmp/nginx.conf
mkdir -p /tmp/nginx_client_temp /tmp/nginx_proxy_temp /tmp/nginx_fastcgi_temp /tmp/nginx_uwsgi_temp /tmp/nginx_scgi_temp

# Start Strapi CMS bound to localhost inside the container
cd /app/cms
HOST=127.0.0.1 PORT="${STRAPI_PORT}" npm run start &
STRAPI_PID=$!

# Start nginx serving Vite frontend + proxying Strapi routes on PORT
nginx -c /tmp/nginx.conf -g "daemon off;" &
NGINX_PID=$!

cleanup() {
  kill "$STRAPI_PID" "$NGINX_PID" 2>/dev/null || true
  wait "$STRAPI_PID" "$NGINX_PID" 2>/dev/null || true
}
trap cleanup INT TERM

# Exit container if either process terminates so Docker can restart it
while kill -0 "$STRAPI_PID" 2>/dev/null && kill -0 "$NGINX_PID" 2>/dev/null; do
  sleep 2
done

cleanup
exit 1

