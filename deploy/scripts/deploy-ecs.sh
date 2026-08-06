#!/usr/bin/env sh
# Leo Lovi Blog · sequential ECS deployment for a 2C2G instance.
set -eu
SCRIPT_DIR=$(CDPATH= cd -- "$(dirname -- "$0")" && pwd)
DEPLOY_DIR=$(CDPATH= cd -- "$SCRIPT_DIR/.." && pwd)
COMPOSE="docker compose --env-file $DEPLOY_DIR/.env -f $DEPLOY_DIR/docker-compose.yml"
[ -f "$DEPLOY_DIR/.env" ] || { echo "ERROR: copy .env.example to deploy/.env first"; exit 1; }
set -a; . "$DEPLOY_DIR/.env"; set +a
[ -n "${GATEWAY_NETWORK:-}" ] && [ "$GATEWAY_NETWORK" != "change-me-caddy-network" ] || { echo "ERROR: set GATEWAY_NETWORK to Campus Run Caddy's Docker network"; exit 1; }
docker network inspect "$GATEWAY_NETWORK" >/dev/null 2>&1 || { echo "ERROR: Docker network $GATEWAY_NETWORK does not exist"; exit 1; }
SWAP_KB=$(awk '/SwapTotal/{print $2}' /proc/meminfo)
[ "${SWAP_KB:-0}" -ge 2000000 ] || { echo "ERROR: at least 2GB swap is required for sequential builds"; exit 1; }
for key in POSTGRES_USER POSTGRES_PASSWORD POSTGRES_DB JWT_SECRET ADMIN_INIT_PASSWORD; do eval value="\${$key:-}"; [ -n "$value" ] && [ "$value" != "change-me" ] && [ "$value" != "change-me-strong" ] && [ "$value" != "change-me-64-random-hex" ] || { echo "ERROR: configure $key"; exit 1; }; done
mkdir -p /srv/blog/media /srv/blog/pg-data
export COMPOSE_PARALLEL_LIMIT=1
echo "[1/5] Pull base images"; $COMPOSE pull db
echo "[2/5] Build API"; $COMPOSE build api
echo "[3/5] Build Web"; $COMPOSE build web
echo "[4/5] Build Admin + internal Nginx"; $COMPOSE build static
echo "[5/5] Start services"; $COMPOSE up -d --remove-orphans
$COMPOSE ps
for service in blogv2-db blogv2-api blogv2-web blogv2-static; do
  attempts=0; status=""
  while [ "$attempts" -lt 18 ]; do
    status=$(docker inspect -f '{{if .State.Health}}{{.State.Health.Status}}{{else}}{{.State.Status}}{{end}}' "$service" 2>/dev/null || true)
    [ "$status" = healthy ] || [ "$status" = running ] && break
    attempts=$((attempts + 1)); sleep 5
  done
  echo "$service: $status"
  [ "$status" = healthy ] || [ "$status" = running ] || { echo "ERROR: $service failed health check"; exit 1; }
done
echo "Deployment ready. Reload the existing Caddy after merging deploy/caddy/blog.caddy."
