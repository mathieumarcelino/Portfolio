#!/usr/bin/env bash
# Restaure une sauvegarde de la base du CMS (créée par deploy.sh) :
#
#   ./deploy/restore-cms.sh backups/cms-db-20261130-120000.db.gz
#
# La base actuelle est d'abord sauvegardée, puis le CMS est arrêté, la base
# remplacée et le CMS redémarré. Les fichiers envoyés ne sont pas touchés
# (archive cms-uploads-*.tar.gz à restaurer à la main si besoin).
set -euo pipefail

# Chemin absolu de la sauvegarde, avant que lib.sh ne se place à la racine
file="${1:-}"
if [ -n "$file" ] && [ -f "$file" ]; then
  file="$(cd "$(dirname "$file")" && pwd)/$(basename "$file")"
fi

# shellcheck source-path=SCRIPTDIR source=lib.sh
source "$(dirname "$0")/lib.sh"

[ -n "$file" ] || fail "usage : ./deploy/restore-cms.sh backups/cms-db-AAAAMMJJ-HHMMSS.db.gz"
[ -f "$file" ] || fail "fichier introuvable : $file"
[ "$(gzip -dc "$file" | head -c 15)" = "SQLite format 3" ] || fail "$file n'est pas une sauvegarde SQLite valide"

check_volumes 0
printf 'La base du CMS va être remplacée par %s.\nTaper « restaurer » pour confirmer : ' "$(basename "$file")"
read -r answer
[ "$answer" = restaurer ] || fail "annulé"

log "Sauvegarde de la base actuelle (au cas où)"
backup_cms

log "Restauration"
docker compose stop cms
# Remplacement atomique ; suppression des journaux WAL de l'ancienne base.
# 1001 = utilisateur strapi de l'image (cms/Dockerfile).
docker run --rm -v "$CMS_DB_VOLUME:/data" -v "$(dirname "$file"):/backup:ro" alpine sh -c \
  "gzip -dc '/backup/$(basename "$file")' > /data/data.db.restore && mv /data/data.db.restore /data/data.db && rm -f /data/data.db-wal /data/data.db-shm && chown 1001:1001 /data/data.db"
info "base remplacée"

docker compose up -d cms
wait_cms_healthy || fail "le CMS n'est pas healthy après restauration (logs ci-dessus)"
info "Restauration terminée. Le site n'a pas été reconstruit : publier un contenu dans Strapi ou lancer ./deploy/deploy.sh --no-pull."
