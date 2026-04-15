#!/usr/bin/env bash
# =============================================================================
# backup.sh — Sauvegarde à chaud de la base SQLite de Strapi
#
# Usage :
#   ./scripts/backup.sh
#   BACKUP_DIR=/mnt/nas/backups CMS_CONTAINER=portfolio-cms ./scripts/backup.sh
#
# Dépendances : docker (client), better-sqlite3 (inclus dans le conteneur)
# =============================================================================
set -euo pipefail

CONTAINER="${CMS_CONTAINER:-portfolio-cms}"
BACKUP_DIR="${BACKUP_DIR:-./backups}"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
BACKUP_FILE="${BACKUP_DIR}/strapi_${TIMESTAMP}.db"
KEEP_DAYS="${KEEP_DAYS:-30}"

# ── Vérifications ─────────────────────────────────────────────────────────────
if ! docker inspect "$CONTAINER" &>/dev/null; then
  echo "[ERROR] Conteneur '$CONTAINER' introuvable ou arrêté." >&2
  exit 1
fi

mkdir -p "$BACKUP_DIR"

echo "[$(date -Iseconds)] Démarrage de la sauvegarde SQLite (Online Backup API)…"

# ── Backup via VACUUM INTO (synchrone, cohérent, sans verrouiller la DB) ──────
docker exec "$CONTAINER" node -e "
  const D = require('/app/node_modules/better-sqlite3');
  const db = new D('/app/.tmp/data.db', { readonly: true });
  try {
    db.exec(\"VACUUM INTO '/tmp/strapi_backup.db'\");
    db.close();
    process.stdout.write('Backup SQLite terminé.\n');
  } catch (err) {
    process.stderr.write('Erreur backup : ' + err.message + '\n');
    process.exit(1);
  }
"

# ── Extraction du backup hors du conteneur ────────────────────────────────────
docker cp "${CONTAINER}:/tmp/strapi_backup.db" "$BACKUP_FILE"
docker exec "$CONTAINER" rm -f /tmp/strapi_backup.db

echo "[$(date -Iseconds)] Backup enregistré : $BACKUP_FILE ($(du -sh "$BACKUP_FILE" | cut -f1))"

# ── Purge des anciens backups ─────────────────────────────────────────────────
PRUNED=$(find "$BACKUP_DIR" -name "strapi_*.db" -mtime +"$KEEP_DAYS" -print -delete 2>/dev/null | wc -l)
if [[ "$PRUNED" -gt 0 ]]; then
  echo "[$(date -Iseconds)] $PRUNED fichier(s) supprimé(s) (antérieurs à $KEEP_DAYS jours)"
fi

echo "[$(date -Iseconds)] Sauvegarde terminée avec succès."
