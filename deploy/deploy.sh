#!/usr/bin/env bash
# Déploiement complet sur le VPS, depuis la racine du dépôt :
#
#   ./deploy/deploy.sh               sauvegarde, git pull, CMS, site
#   ./deploy/deploy.sh --no-pull     sans git pull (code déjà à jour)
#   ./deploy/deploy.sh --backup-only sauvegarde du CMS uniquement
#   ./deploy/deploy.sh --init        première installation : crée les volumes
#                                    du CMS s'ils n'existent pas
#
# Version du CMS : CMS_IMAGE_TAG (défaut latest), ex. pour revenir en arrière :
#   CMS_IMAGE_TAG=sha-1a2b3c4 ./deploy/deploy.sh --no-pull
set -euo pipefail
# shellcheck source-path=SCRIPTDIR source=lib.sh
source "$(dirname "$0")/lib.sh"

PULL=1
INIT=0
BACKUP_ONLY=0
for arg in "$@"; do
  case "$arg" in
    --no-pull) PULL=0 ;;
    --init) INIT=1 ;;
    --backup-only) BACKUP_ONLY=1 ;;
    -h | --help)
      sed -n '2,13p' "$0"
      exit 0
      ;;
    *) fail "option inconnue : $arg (voir --help)" ;;
  esac
done

log "Vérifications"
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 requis (commande « docker compose »)"
[ -f .env ] || fail ".env manquant à la racine (voir .env.exemple)"
[ -f cms/.env ] || fail "cms/.env manquant (secrets Strapi, voir cms/.env.example)"
docker network inspect proxy >/dev/null 2>&1 || fail "réseau Docker « proxy » introuvable"
check_volumes "$INIT"

log "Sauvegarde du CMS"
backup_cms
[ "$BACKUP_ONLY" = 1 ] && exit 0

if [ "$PULL" = 1 ]; then
  log "Mise à jour du code"
  git pull --ff-only
fi

# Bascule depuis l'ancien déploiement : le conteneur portfolio-cms ne doit
# pas appartenir à un autre projet Compose (ancien « portfoliocms »).
owner="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project"}}' "$CMS_CONTAINER" 2>/dev/null || true)"
if [ -n "$owner" ] && [ "$owner" != portfolio ]; then
  owner_dir="$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$CMS_CONTAINER" 2>/dev/null || true)"
  fail "le conteneur $CMS_CONTAINER appartient encore au projet Compose « $owner » (ancien déploiement). L'arrêter d'abord, SANS -v pour garder les données : cd ${owner_dir:-<dossier du projet $owner>} && docker compose down"
fi

log "CMS : ghcr.io/mathieumarcelino/portfolio-cms:${CMS_IMAGE_TAG:-latest}"
previous="$(docker inspect -f '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$CMS_CONTAINER" 2>/dev/null || true)"
docker compose pull cms
docker compose up -d cms
if ! wait_cms_healthy; then
  hint=""
  [ -n "$previous" ] && hint=" Revenir à la version précédente : CMS_IMAGE_TAG=sha-${previous:0:7} ./deploy/deploy.sh --no-pull."
  fail "le CMS n'est pas healthy (logs ci-dessus). Le site n'a pas été reconstruit.$hint Sauvegarde disponible dans $BACKUP_DIR (restauration : ./deploy/restore-cms.sh)."
fi

log "Site et récepteur du webhook"
# CACHE_BUST : relit le contenu de Strapi (voir Dockerfile)
CACHE_BUST="$(date +%s)" docker compose up -d --build portfolio-app portfolio-webhook

log "Nettoyage des images orphelines"
docker image prune -f >/dev/null
info "fait"

log "État"
docker compose ps --format 'table {{.Name}}\t{{.Status}}'
