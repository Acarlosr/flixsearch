#!/usr/bin/env bash
set -euo pipefail

# Backup automatizado do PostgreSQL (flixsearch-postgres) com rotação por retenção.
# Uso: ./scripts/backup-postgres.sh

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env"
BACKUP_DIR="${ROOT_DIR}/backups/postgres"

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
BACKUP_RETENTION_DAYS="${BACKUP_RETENTION_DAYS:-14}"

mkdir -p "$BACKUP_DIR"

TIMESTAMP="$(date +%Y%m%d_%H%M%S)"
OUT_FILE="${BACKUP_DIR}/${POSTGRES_DB}_${TIMESTAMP}.sql.gz"
TMP_FILE="${OUT_FILE}.tmp"

echo "📦 Iniciando backup de '${POSTGRES_DB}'..."
docker exec flixsearch-postgres \
  pg_dump -U "${POSTGRES_USER}" -d "${POSTGRES_DB}" --clean --if-exists --no-owner \
  | gzip -9 > "${TMP_FILE}"

if [[ ! -s "${TMP_FILE}" ]] || ! gzip -t "${TMP_FILE}" 2>/dev/null; then
  rm -f "${TMP_FILE}"
  echo "❌ Falha na verificação de integridade do backup!" >&2
  exit 1
fi

mv "${TMP_FILE}" "${OUT_FILE}"
chmod 600 "${OUT_FILE}"

SIZE="$(du -h "${OUT_FILE}" | cut -f1)"
echo "✅ Backup concluído: ${OUT_FILE} (${SIZE})"

echo "🧹 Removendo backups com mais de ${BACKUP_RETENTION_DAYS} dias..."
find "${BACKUP_DIR}" -maxdepth 1 -type f -name "${POSTGRES_DB}_*.sql.gz" -mtime +"${BACKUP_RETENTION_DAYS}" -delete
