#!/usr/bin/env bash
set -euo pipefail

# Restaura um backup .sql.gz no PostgreSQL do FlixSearch.
# Uso: ./scripts/restore-postgres.sh backups/postgres/flixsearch_YYYYMMDD_HHMMSS.sql.gz

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env"
BACKUP_FILE="${1:-}"

if [[ -z "$BACKUP_FILE" || ! -f "$BACKUP_FILE" ]]; then
  echo "Uso: $0 <caminho-para-backup.sql.gz>" >&2
  exit 1
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "❌ Ficheiro .env não encontrado em ${ENV_FILE}." >&2
  exit 1
fi

set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

POSTGRES_USER="${POSTGRES_USER:-flixsearch}"
POSTGRES_DB="${POSTGRES_DB:-flixsearch}"

read -r -p "⚠️  Isso vai SOBRESCREVER a base '${POSTGRES_DB}' com '${BACKUP_FILE}'. Continuar? (digite 'sim'): " CONFIRM
if [[ "$CONFIRM" != "sim" ]]; then
  echo "Cancelado."
  exit 0
fi

echo "🔄 Restaurando '${BACKUP_FILE}'..."
gunzip -c "${BACKUP_FILE}" | docker exec -i flixsearch-postgres psql -U "${POSTGRES_USER}" -d "${POSTGRES_DB}"
echo "✅ Restauração concluída!"
