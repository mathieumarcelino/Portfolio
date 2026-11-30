#!/usr/bin/env bash
# Fonctions communes à deploy.sh et restore-cms.sh (à sourcer, pas à exécuter).

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT" || exit 1

CMS_CONTAINER=portfolio-cms
BACKUP_DIR="${BACKUP_DIR:-$ROOT/backups}"
BACKUP_KEEP="${BACKUP_KEEP:-14}"
HEALTH_TIMEOUT="${HEALTH_TIMEOUT:-180}"

log() { printf '\n\033[1m==> %s\033[0m\n' "$*"; }
info() { printf '    %s\n' "$*"; }
fail() {
  printf '\n\033[31mERREUR : %s\033[0m\n' "$*" >&2
  exit 1
}

# Valeur d'une variable du .env, sans exécuter le fichier
env_value() {
  [ -f "$ROOT/.env" ] || return 0
  grep -E "^$1=" "$ROOT/.env" | tail -1 | cut -d= -f2- | sed -e 's/^["'\'']//' -e 's/["'\'']$//'
}

CMS_DB_VOLUME="${CMS_DB_VOLUME:-$(env_value CMS_DB_VOLUME)}"
CMS_DB_VOLUME="${CMS_DB_VOLUME:-portfolio-cms_sqlite_data}"
CMS_UPLOADS_VOLUME="${CMS_UPLOADS_VOLUME:-$(env_value CMS_UPLOADS_VOLUME)}"
CMS_UPLOADS_VOLUME="${CMS_UPLOADS_VOLUME:-portfolio-cms_uploads_data}"

cms_running() {
  [ "$(docker inspect -f '{{.State.Running}}' "$CMS_CONTAINER" 2>/dev/null)" = true ]
}

# Les volumes du CMS doivent exister : on ne les crée JAMAIS implicitement,
# sinon une faute de nom ferait démarrer Strapi sur une base vide.
check_volumes() {
  local init="${1:-0}" v
  for v in "$CMS_DB_VOLUME" "$CMS_UPLOADS_VOLUME"; do
    if docker volume inspect "$v" >/dev/null 2>&1; then
      info "volume $v : présent"
    elif [ "$init" = 1 ]; then
      docker volume create "$v" >/dev/null
      info "volume $v : créé (première installation)"
    else
      fail "volume « $v » introuvable. Vérifier le nom avec « docker volume ls » et le renseigner dans .env (CMS_DB_VOLUME / CMS_UPLOADS_VOLUME). Pour une toute première installation uniquement : --init."
    fi
  done
}

# Sauvegarde de la base SQLite et des fichiers envoyés dans $BACKUP_DIR
backup_cms() {
  local stamp db
  stamp="$(date +%Y%m%d-%H%M%S)"
  db="$BACKUP_DIR/cms-db-$stamp.db"
  mkdir -p "$BACKUP_DIR"

  if cms_running; then
    # Copie cohérente pendant que Strapi tourne : API de sauvegarde de SQLite
    docker exec "$CMS_CONTAINER" node -e \
      "require('better-sqlite3')('.tmp/data.db',{readonly:true}).backup('.tmp/deploy-backup.db').then(()=>{},e=>{console.error(e);process.exit(1)})"
    docker cp -q "$CMS_CONTAINER:/app/.tmp/deploy-backup.db" "$db"
    docker exec "$CMS_CONTAINER" rm -f .tmp/deploy-backup.db
  elif docker run --rm -v "$CMS_DB_VOLUME:/data:ro" alpine test -f /data/data.db; then
    # CMS arrêté : copie directe du fichier
    docker run --rm -v "$CMS_DB_VOLUME:/data:ro" -v "$BACKUP_DIR:/backup" alpine cp /data/data.db "/backup/cms-db-$stamp.db"
  else
    info "aucune base à sauvegarder (première installation ?)"
    return 0
  fi

  # Contrôle : un fichier SQLite valide commence par « SQLite format 3 »
  [ "$(head -c 15 "$db")" = "SQLite format 3" ] || fail "sauvegarde invalide : $db"
  gzip "$db"
  info "base : $db.gz ($(du -h "$db.gz" | cut -f1))"

  docker run --rm -v "$CMS_UPLOADS_VOLUME:/data:ro" -v "$BACKUP_DIR:/backup" alpine \
    tar czf "/backup/cms-uploads-$stamp.tar.gz" -C /data .
  info "fichiers envoyés : $BACKUP_DIR/cms-uploads-$stamp.tar.gz ($(du -h "$BACKUP_DIR/cms-uploads-$stamp.tar.gz" | cut -f1))"

  # Rotation : on garde les $BACKUP_KEEP plus récentes de chaque type
  local pattern
  for pattern in 'cms-db-*.db.gz' 'cms-uploads-*.tar.gz'; do
    find "$BACKUP_DIR" -maxdepth 1 -name "$pattern" -printf '%T@ %p\n' | sort -rn | tail -n +$((BACKUP_KEEP + 1)) | cut -d' ' -f2- | xargs -r rm -f --
  done
}

# Attend que le CMS soit « healthy » (contrôle de santé de l'image)
wait_cms_healthy() {
  local waited=0 status
  while [ "$waited" -lt "$HEALTH_TIMEOUT" ]; do
    status="$(docker inspect -f '{{.State.Health.Status}}' "$CMS_CONTAINER" 2>/dev/null || echo absent)"
    case "$status" in
      healthy)
        info "CMS healthy après ${waited}s"
        return 0
        ;;
      unhealthy | absent) break ;;
    esac
    sleep 3
    waited=$((waited + 3))
  done
  docker logs --tail 30 "$CMS_CONTAINER" 2>&1 | sed 's/^/    | /' || true
  return 1
}
