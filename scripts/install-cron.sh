#!/usr/bin/env bash
set -euo pipefail

# Instala cron jobs idempotentes no VPS para:
# 1) Backup diário do PostgreSQL às 03:00
# 2) Reload semanal do Nginx (domingo 04:00) para aplicar certificados renovados pelo Certbot

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
MARKER="# flixsearch-managed-cron"

BACKUP_CMD="0 3 * * * ${ROOT_DIR}/scripts/backup-postgres.sh >> ${ROOT_DIR}/backups/postgres/backup.log 2>&1 ${MARKER}"
RELOAD_CMD="0 4 * * 0 cd ${ROOT_DIR} && docker compose exec -T flixsearch-nginx nginx -s reload >> /dev/null 2>&1 ${MARKER}"

EXISTING="$(crontab -l 2>/dev/null | grep -v "${MARKER}" || true)"

{
  [[ -n "$EXISTING" ]] && echo "$EXISTING"
  echo "$BACKUP_CMD"
  echo "$RELOAD_CMD"
} | crontab -

echo "✅ Cron jobs do FlixSearch instalados:"
crontab -l | grep "${MARKER}"
