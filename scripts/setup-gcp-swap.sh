#!/usr/bin/env bash
set -euo pipefail

# Cria 2 GB de swap em VPS de 1 GB RAM (como GCP e2-micro) para evitar OOM durante builds Docker.
# Uso: sudo ./scripts/setup-gcp-swap.sh

SWAP_FILE="/swapfile"
SWAP_SIZE="2G"

if swapon --show | grep -q "${SWAP_FILE}"; then
  echo "✅ Swap já está ativo em ${SWAP_FILE}:"
  free -h
  exit 0
fi

echo "💾 Criando swap de ${SWAP_SIZE} em ${SWAP_FILE}..."
fallocate -l "${SWAP_SIZE}" "${SWAP_FILE}"
chmod 600 "${SWAP_FILE}"
mkswap "${SWAP_FILE}"
swapon "${SWAP_FILE}"

if ! grep -q "^${SWAP_FILE} " /etc/fstab; then
  echo "${SWAP_FILE} none swap sw 0 0" >> /etc/fstab
fi

sysctl -w vm.swappiness=10 >/dev/null
if ! grep -q "^vm.swappiness=" /etc/sysctl.conf; then
  echo "vm.swappiness=10" >> /etc/sysctl.conf
fi

echo "✅ Swap configurado com sucesso:"
free -h
