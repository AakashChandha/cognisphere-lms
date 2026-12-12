#!/usr/bin/env sh
# Deploy the current git branch to this machine. The only deploy command.
#   sudo scripts/deploy.sh                       # pull latest code + images, restart
#   sudo IMAGE_TAG=<sha> scripts/deploy.sh --no-pull  # roll back to an older build
#
# Normally started by the "Deploy" GitHub Action (Actions tab > Deploy > Run
# workflow), which builds the images first. Images are never built here.
# A copy of the database is saved before anything changes.

. "$(dirname "$0")/lib.sh"

if [ "${1:-}" != "--no-pull" ]; then
  log "Pulling latest code"
  git pull --ff-only
  # The shell has already read the old copy of this script; run the new one.
  exec "$0" --no-pull
fi

dump="/var/backups/lms/db-$(date +%Y%m%d-%H%M)-pre-deploy.dump"
log "Saving the database to ${dump}"
mkdir -p /var/backups/lms
docker compose exec -T postgres pg_dump -Fc -U "$(envval POSTGRES_USER)" "$(envval POSTGRES_DB)" > "$dump"
[ -s "$dump" ] || die "Database copy is empty; nothing was changed"

log "Pulling images (tag ${IMAGE_TAG:-latest})"
docker compose pull migrate backend frontend

log "Starting stack (migrations run first, then the API, then the site)"
docker compose up -d --remove-orphans

log "Removing old images"
docker image prune -af >/dev/null

site="$(envval SITE_ADDRESS)"
case "$site" in
  ""|:*) health_url="http://127.0.0.1/api/health" ;;
  *)     health_url="https://${site}/api/health" ;;
esac

log "Waiting for ${health_url}"
i=0
until curl -fsS -m 5 "$health_url" >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -ge 30 ]; then
    docker compose ps
    die "API did not become healthy within 150s. Check: docker compose logs backend migrate"
  fi
  sleep 5
done

log "Deployed. $(git log -1 --format='%h %s')"
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
