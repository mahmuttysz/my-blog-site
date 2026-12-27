#!/bin/bash
set -euo pipefail

LOG=/var/log/portfolio-deploy.log
exec >>"$LOG" 2>&1

echo "===== $(date -Is) deploy start ====="
cd /opt/docker/portfolio-web-site

git fetch origin main
git reset --hard origin/main

docker compose -f docker-compose.prod.yml -f docker-compose.limits.yml up -d --build --remove-orphans
# Recreate built services so they attach to the newly tagged images.
docker compose -f docker-compose.prod.yml -f docker-compose.limits.yml up -d --force-recreate --no-build --no-deps app queue scheduler web
docker compose -f docker-compose.prod.yml -f docker-compose.limits.yml restart web
docker compose -f docker-compose.prod.yml -f docker-compose.limits.yml ps

echo "===== $(date -Is) deploy done ====="
