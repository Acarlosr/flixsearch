#!/usr/bin/env bash
set -euo pipefail

# Emite certificado Let's Encrypt (Certbot webroot) e ativa HTTPS no Nginx.
# Uso: ./scripts/init-letsencrypt.sh [--staging]

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
ENV_FILE="${ROOT_DIR}/.env"
STAGING_FLAG=""

if [[ "${1:-}" == "--staging" ]]; then
  STAGING_FLAG="--staging"
  echo "⚠️  Modo staging ativado (certificado de teste Let's Encrypt)."
fi

if [[ ! -f "$ENV_FILE" ]]; then
  echo "❌ Ficheiro .env não encontrado em ${ENV_FILE}."
  exit 1
fi

set -a
# shellcheck source=/dev/null
source "$ENV_FILE"
set +a

: "${FLIXSEARCH_DOMAIN:?Defina FLIXSEARCH_DOMAIN no .env}"
: "${FLIXSEARCH_API_DOMAIN:?Defina FLIXSEARCH_API_DOMAIN no .env}"
: "${CERTBOT_EMAIL:?Defina CERTBOT_EMAIL no .env}"
FLIXSEARCH_STATUS_DOMAIN="${FLIXSEARCH_STATUS_DOMAIN:-status.${FLIXSEARCH_DOMAIN}}"

cd "$ROOT_DIR"

echo "1️⃣  Preparando Nginx em modo HTTP para desafio ACME..."
cat > "${ROOT_DIR}/nginx/flixsearch.conf" <<EOF
server {
    listen 80;
    server_name ${FLIXSEARCH_DOMAIN} ${FLIXSEARCH_API_DOMAIN} ${FLIXSEARCH_STATUS_DOMAIN};

    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }

    location / {
        return 200 'FlixSearch ACME ready';
        add_header Content-Type text/plain;
    }
}
EOF

docker compose up -d flixsearch-nginx
docker compose exec -T flixsearch-nginx nginx -s reload

echo "2️⃣  Solicitando certificado SSL para:"
echo "    - ${FLIXSEARCH_DOMAIN}"
echo "    - ${FLIXSEARCH_API_DOMAIN}"
echo "    - ${FLIXSEARCH_STATUS_DOMAIN}"

docker compose run --rm --entrypoint certbot flixsearch-certbot certonly \
  --webroot \
  -w /var/www/certbot \
  --email "${CERTBOT_EMAIL}" \
  --agree-tos \
  --no-eff-email \
  --non-interactive \
  ${STAGING_FLAG} \
  -d "${FLIXSEARCH_DOMAIN}" \
  -d "${FLIXSEARCH_API_DOMAIN}" \
  -d "${FLIXSEARCH_STATUS_DOMAIN}"

echo "3️⃣  Renderizando configuração HTTPS do Nginx..."
sed \
  -e "s|\${FLIXSEARCH_DOMAIN}|${FLIXSEARCH_DOMAIN}|g" \
  -e "s|\${FLIXSEARCH_API_DOMAIN}|${FLIXSEARCH_API_DOMAIN}|g" \
  -e "s|\${FLIXSEARCH_STATUS_DOMAIN}|${FLIXSEARCH_STATUS_DOMAIN}|g" \
  "${ROOT_DIR}/nginx/flixsearch-ssl.conf.template" > "${ROOT_DIR}/nginx/flixsearch.conf"

echo "4️⃣  Testando e recarregando Nginx..."
docker compose exec -T flixsearch-nginx nginx -t
docker compose exec -T flixsearch-nginx nginx -s reload
docker compose up -d flixsearch-certbot

echo "✅ HTTPS ativado com sucesso para ${FLIXSEARCH_DOMAIN}, ${FLIXSEARCH_API_DOMAIN} e ${FLIXSEARCH_STATUS_DOMAIN}!"
