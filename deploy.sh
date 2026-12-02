#!/bin/bash
# =====================================================================
# Production Deployment Script for frontend.eclatconnect.com
# =====================================================================
set -e

echo "=========================================================="
echo " Starting Deployment for frontend.eclatconnect.com       "
echo "=========================================================="

TARGET_PORT="${PORT:-3090}"
CONTAINER_NAME="eclatconnect-frontend"

# 1. Ensure external Docker network exists (named eclat_network in production)
if ! docker network inspect eclat_network >/dev/null 2>&1; then
  echo "Creating Docker network 'eclat_network'..."
  docker network create eclat_network || true
fi

# 2. Build the new image FIRST while current container stays online
echo "Building updated Docker image..."
docker compose build

# 3. Disable auto-restart on legacy/test containers (without deleting eclat-frontend-test)
echo "Disabling auto-restart on legacy containers..."
for LEGACY in eclat-frontend-test eclat-frontend; do
  if docker ps -a --format '{{.Names}}' | grep -qx "$LEGACY"; then
    docker stop "$LEGACY" 2>/dev/null || true
    docker update --restart=no "$LEGACY" 2>/dev/null || true
  fi
done

# 4. Stop any container currently binding TARGET_PORT to avoid "port is already allocated"
echo "Checking if port ${TARGET_PORT} is in use by another container..."
OLD_PORT_CONTAINERS=$(docker ps -q --filter "publish=${TARGET_PORT}" 2>/dev/null || true)
if [ -n "$OLD_PORT_CONTAINERS" ]; then
  echo "Stopping container(s) holding port ${TARGET_PORT}: $OLD_PORT_CONTAINERS"
  docker stop $OLD_PORT_CONTAINERS || true
fi

# 5. Remove any existing / stale container holding our exact container name
echo "Cleaning up previous '${CONTAINER_NAME}' container..."
docker compose down --remove-orphans 2>/dev/null || true
if docker ps -a --format '{{.Names}}' | grep -qx "$CONTAINER_NAME"; then
  docker rm -f "$CONTAINER_NAME" || true
fi

# 6. Start the freshly built container immediately
echo "Starting container with Docker Compose..."
docker compose up -d --no-build --force-recreate

# 7. Connect Caddy to eclat_network if running and reload so DNS resolves cleanly
if docker ps -qf "name=ihrms-caddy-1" | grep -q .; then
  echo "Connecting ihrms-caddy-1 to eclat_network..."
  docker network connect eclat_network ihrms-caddy-1 2>/dev/null || true
  docker exec -w /etc/caddy ihrms-caddy-1 caddy reload --force 2>/dev/null || true
fi

# 8. Wait for health check
echo "Waiting 5 seconds for health status..."
sleep 5

# 9. Display status & clean up dangling images
echo ""
echo "Container Status:"
docker compose ps
docker image prune -f >/dev/null 2>&1 || true

echo ""
echo "=========================================================="
echo " Deployment Complete!"
echo " Domain: https://frontend.eclatconnect.com"
echo " Local Container Port: http://127.0.0.1:${TARGET_PORT}"
echo "=========================================================="
