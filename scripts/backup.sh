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

# ── Backup via better-sqlite3 (API de backup en ligne, sans verrouiller la DB) ─
docker exec "$CONTAINER" node - <<'JSEOF'
const Database = require('/app/node_modules/better-sqlite3');
const db = new Database('/app/.tmp/data.db', { readonly: true });
db.backup('/tmp/strapi_backup.db')
  .then(() => {
    db.close();
    console.log('Backup SQLite terminé.');
  })
  .catch(err => {
    console.error('Erreur backup :', err.message);
    process.exit(1);
  });
JSEOF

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
