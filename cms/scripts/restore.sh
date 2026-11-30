#!/usr/bin/env bash
# =============================================================================
# restore.sh — Restauration de la base SQLite Strapi depuis un backup
#
# Usage :
#   ./scripts/restore.sh ./backups/strapi_20260415_120000.db
#
# ⚠  Le conteneur sera redémarré après la restauration.
# =============================================================================
set -euo pipefail

CONTAINER="${CMS_CONTAINER:-portfolio-cms}"
BACKUP_FILE="${1:-}"

# ── Vérifications ─────────────────────────────────────────────────────────────
if [[ -z "$BACKUP_FILE" ]]; then
  echo "Usage : $0 <chemin_vers_backup.db>" >&2
  echo "Exemple : $0 ./backups/strapi_20260415_120000.db" >&2
  exit 1
fi

if [[ ! -f "$BACKUP_FILE" ]]; then
  echo "[ERROR] Fichier de backup introuvable : $BACKUP_FILE" >&2
  exit 1
fi

if ! docker inspect "$CONTAINER" &>/dev/null; then
  echo "[ERROR] Conteneur '$CONTAINER' introuvable." >&2
  exit 1
fi

echo "[$(date -Iseconds)] Restauration depuis : $BACKUP_FILE"

# ── Confirmation de sécurité ──────────────────────────────────────────────────
read -rp "⚠  Cette opération va ÉCRASER la base actuelle. Confirmer ? [oui/N] " CONFIRM
if [[ "${CONFIRM,,}" != "oui" ]]; then
  echo "Restauration annulée."
  exit 0
fi

# ── Arrêt propre du conteneur ─────────────────────────────────────────────────
echo "[$(date -Iseconds)] Arrêt du conteneur…"
docker stop "$CONTAINER"

# ── Copie du fichier de restauration dans le volume ───────────────────────────
echo "[$(date -Iseconds)] Injection du backup dans le volume SQLite…"

# Démarrage temporaire pour accéder au volume (sans lancer Strapi)
docker run --rm \
  --volumes-from "$CONTAINER" \
  -v "$(realpath "$BACKUP_FILE"):/restore_source.db:ro" \
  node:20-alpine \
  sh -c "cp /restore_source.db /app/.tmp/data.db && chown 1001:1001 /app/.tmp/data.db && echo 'Fichier restauré.'"

# ── Redémarrage du conteneur ──────────────────────────────────────────────────
echo "[$(date -Iseconds)] Redémarrage du conteneur…"
docker start "$CONTAINER"

echo "[$(date -Iseconds)] Restauration terminée. Vérifiez les logs : docker logs -f $CONTAINER"
