# 🎬 FlixSearch

Busca unificada de torrents com **Prowlarr**, **bitmagnet**, **PostgreSQL**, **Auth0**, classificação por **IA** (OpenRouter / Gemini), **HTTPS/Certbot**, **backups automatizados** e **Uptime Kuma**.

## Estrutura do Projeto

```text
flixsearch/
├── docker-compose.yml               # Stack completo (Prowlarr, bitmagnet, Postgres, Backend, Frontend, Nginx, Certbot, Uptime Kuma)
├── .env.example                     # Template de variáveis de ambiente
├── nginx/
│   ├── flixsearch.conf              # Config ativa do Nginx (HTTP inicial; atualizada para HTTPS pelo script)
│   └── flixsearch-ssl.conf.template # Template HTTPS (TLS 1.2/1.3, HSTS, Frontend, API e Uptime Kuma)
├── scripts/
│   ├── init-letsencrypt.sh          # Emite certificado Let's Encrypt e ativa HTTPS no Nginx
│   ├── backup-postgres.sh           # Backup comprimido do PostgreSQL com rotação por retenção
│   ├── restore-postgres.sh          # Restauração segura de backup .sql.gz
│   └── install-cron.sh              # Instala cron diário de backup + reload semanal do Nginx
├── backend/                         # API em Node.js + TypeScript (Express + Auth0 JWT + IA)
└── frontend/                        # Interface em React + Vite + Tailwind CSS + Auth0
```

## Subindo em Produção (VPS)

1. Copie `.env.example` para `.env`, preencha suas credenciais e proteja as permissões:
   ```bash
   cp .env.example .env
   chmod 600 .env
   ```
2. Aponte os registros DNS (`A`) para o IP do VPS:
   - `flixsearch.seudominio.com`
   - `api.flixsearch.seudominio.com`
   - `status.flixsearch.seudominio.com`
3. Suba todos os serviços:
   ```bash
   docker compose up -d --build
   ```
4. Ative o **HTTPS com Let's Encrypt**:
   ```bash
   # Teste primeiro em staging se quiser validar o DNS sem gastar rate limit:
   ./scripts/init-letsencrypt.sh --staging

   # Emissão em produção:
   ./scripts/init-letsencrypt.sh
   ```
5. Instale o **cron de backups diários** e reload semanal do Nginx:
   ```bash
   ./scripts/install-cron.sh
   ```
6. Configure o Prowlarr (via túnel SSH `ssh -L 9696:127.0.0.1:9696 usuario@vps`), copie a **API Key** (`Settings → General → Security`) para `PROWLARR_API_KEY` no `.env` e reinicie o backend:
   ```bash
   docker compose up -d --force-recreate flixsearch-backend
   ```

## Monitorização (Uptime Kuma)

Acesse `https://status.flixsearch.seudominio.com` (ou via túnel SSH na porta `3001`), crie sua conta de administrador e cadastre os monitores internos na rede Docker:

| Serviço | Tipo | Alvo |
| --- | --- | --- |
| FlixSearch API | HTTP(s) | `http://flixsearch-backend:8080/health` |
| FlixSearch Web | HTTP(s) | `https://flixsearch.seudominio.com` |
| Prowlarr | HTTP(s) | `http://flixsearch-prowlarr:9696/ping` |
| bitmagnet | HTTP(s) | `http://flixsearch-bitmagnet:3333/status` |
| PostgreSQL | TCP Port | `flixsearch-postgres` porta `5432` |

## Backups do PostgreSQL

- **Backup manual:** `./scripts/backup-postgres.sh` (salva em `backups/postgres/` e limpa arquivos mais antigos que `BACKUP_RETENTION_DAYS`).
- **Restauração:** `./scripts/restore-postgres.sh backups/postgres/flixsearch_YYYYMMDD_HHMMSS.sql.gz`

## Desenvolvimento Local

```bash
# Backend
cd backend && npm install && npm run dev

# Frontend (em outro terminal)
cd frontend && npm install && npm run dev
```

> Para testar localmente sem Auth0 configurado, defina `AUTH0_DEV_BYPASS=true` no `.env` com `NODE_ENV=development`.

## Endpoints da API

| Método | Rota | Descrição | Proteção |
| --- | --- | --- | --- |
| `GET` | `/health` | Health check | Público |
| `GET` | `/api/me` | Perfil do utilizador autenticado | JWT Auth0 |
| `GET` | `/api/search?q=...&category=...` | Busca agregada (Prowlarr + bitmagnet) | JWT Auth0 |
| `GET` | `/api/indexers` | Lista de indexadores ativos | JWT Auth0 |
| `POST` | `/api/ai/classify` | Classifica e limpa resultados com IA | JWT Auth0 + rate limit |
