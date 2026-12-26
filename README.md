# 🎬 FlixSearch

**Busca unificada de torrents** com agregação multi-indexador (**Prowlarr** + **bitmagnet**), autenticação segura (**Auth0 JWT RS256**), limpeza e classificação inteligente de resultados por **IA** (**OpenRouter** ou **Google Gemini**), proxy reverso com **HTTPS automático (Let's Encrypt)**, backups automatizados do PostgreSQL e monitorização com **Uptime Kuma**.

---

## Sumário

- [Funcionalidades](#funcionalidades)
- [Arquitetura](#arquitetura)
- [Stack Tecnológica](#stack-tecnológica)
- [Estrutura do Projeto](#estrutura-do-projeto)
- [Modos de Implantação (Completo vs. Lite)](#modos-de-implantação-completo-vs-lite)
- [Implantação em Produção (Passo a Passo)](#implantação-em-produção-passo-a-passo)
- [Configuração do Auth0 + Google](#configuração-do-auth0--google)
- [Variáveis de Ambiente](#variáveis-de-ambiente)
- [Referência da API](#referência-da-api)
- [Monitorização (Uptime Kuma)](#monitorização-uptime-kuma)
- [Backups e Restauração](#backups-e-restauração)
- [Desenvolvimento Local e Testes](#desenvolvimento-local-e-testes)
- [Manutenção e Solução de Problemas](#manutenção-e-solução-de-problemas)

---

## Funcionalidades

- **Busca Agregada e Deduplicada:** consulta simultaneamente todos os indexadores configurados no **Prowlarr** e (no modo completo) a base DHT do **bitmagnet**, deduplicando por `infoHash` (mantendo a entrada com mais *seeders*) e tolerando falhas parciais de fontes.
- **Classificação e Limpeza por IA:** envia até 25 resultados para **OpenRouter** ou **Google Gemini** para extrair título limpo, ano, qualidade (`2160p`, `1080p`, `WEB-DL`, etc.), codec (`x265`, `AV1`, etc.), idioma, pontuação de confiabilidade (`0–100`) e alerta de torrents suspeitos/falsos (`isLikelyFake`).
- **Interface Moderna (React + Tailwind v4):**
  - Filtros por categoria (`Todos`, `Filmes`, `Séries`, `Músicas`, `Jogos`, `Software`, `Livros`);
  - Barra de filtros instantâneos por fonte (`Prowlarr` / `bitmagnet`), texto livre (ex.: `1080p`, `x265`) e opção **"Ocultar suspeitos"** após análise da IA;
  - Ordenação por *seeders*, tamanho (maior/menor) e data de publicação;
  - Histórico de buscas recentes salvo em `localStorage`;
  - Abertura direta e cópia rápida de links `magnet:` + download de `.torrent`;
  - Painel de status dos indexadores ativos.
- **Segurança Pronta para Produção:** validação JWT `RS256` (Auth0), headers `helmet`, CORS configurável, rate limiting geral (`60 req/min`) e dedicado para IA (`10 req/min`), portas internas restritas a `127.0.0.1` e HTTPS com TLS 1.2/1.3 + HSTS.

---

## Arquitetura

```mermaid
flowchart LR
    User["Navegador / Utilizador"] -->|HTTPS 443| Nginx["Nginx Reverse Proxy + Certbot SSL"]
    Nginx -->|"/"| Frontend["Frontend (React + Vite + Tailwind)"]
    Nginx -->|"/api/* e /health"| Backend["Backend API (Node.js + Express + TS)"]
    Nginx -->|"status.*"| Kuma["Uptime Kuma (Modo Completo)"]

    Frontend -.->|Login OAuth2 / OIDC| Auth0["Auth0 + Google"]
    Backend -->|Valida JWT RS256| Auth0
    Backend -->|REST API| Prowlarr["Prowlarr (Indexadores)"]
    Backend -->|GraphQL opcional| Bitmagnet["bitmagnet DHT (Modo Completo)"]
    Bitmagnet --> Postgres[("PostgreSQL 16")]
    Backend -->|POST /api/ai/classify| AI["OpenRouter / Google Gemini"]
```

---

## Stack Tecnológica

| Camada | Tecnologia |
| --- | --- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Lucide Icons, `@auth0/auth0-react` |
| **Backend** | Node.js 22, TypeScript, Express 4, Zod, `express-oauth2-jwt-bearer`, `express-rate-limit`, `helmet` |
| **Testes** | Vitest, Supertest |
| **Indexação** | Prowlarr (`linuxserver/prowlarr`), bitmagnet (`ghcr.io/bitmagnet-io/bitmagnet`) |
| **Banco de Dados** | PostgreSQL 16 Alpine (modo completo) |
| **Infraestrutura** | Docker Compose, Nginx Alpine, Certbot (Let's Encrypt), Uptime Kuma |
| **IA** | OpenRouter API / Google Gemini API |

---

## Estrutura do Projeto

```text
flixsearch/
├── docker-compose.yml                  # Stack completo (4 GB+ RAM)
├── docker-compose.lite.yml             # Stack enxuto para GCP e2-micro (1 GB RAM)
├── .env.example                        # Template de variáveis de ambiente
├── .gitignore                          # Ignora segredos, builds, dados e backups
├── nginx/
│   ├── flixsearch.conf                 # Configuração ativa do Nginx
│   ├── flixsearch-ssl.conf.template    # Template HTTPS completo (Web + API + Uptime Kuma)
│   └── flixsearch-lite-ssl.conf.template # Template HTTPS Lite (Web + API)
├── scripts/
│   ├── init-letsencrypt.sh             # Emite SSL Let's Encrypt e ativa HTTPS (--lite / --staging)
│   ├── setup-gcp-swap.sh               # Cria 2 GB de swap em VPS de 1 GB RAM
│   ├── backup-postgres.sh              # Backup comprimido com verificação e rotação
│   ├── restore-postgres.sh             # Restauração interativa de backup .sql.gz
│   └── install-cron.sh                 # Cron diário de backup + reload semanal do Nginx
├── backend/
│   ├── Dockerfile                      # Build multi-stage com HEALTHCHECK
│   ├── package.json
│   ├── tsconfig.json
│   └── src/
│       ├── index.ts                    # Entrypoint HTTP + graceful shutdown
│       ├── app.ts                      # Fábrica Express (reutilizada nos testes)
│       ├── config/env.ts               # Validação de ambiente com Zod
│       ├── middleware/                 # Auth0 JWT, Rate Limit e Error Handler
│       ├── routes/                     # /health, /api/me, /api/search, /api/indexers, /api/ai
│       ├── services/                   # Clientes Prowlarr, bitmagnet e IA (OpenRouter/Gemini)
│       ├── types/torrent.ts            # Tipagens compartilhadas
│       └── __tests__/api.test.ts       # Suíte de testes automatizados (8 cenários)
└── frontend/
    ├── Dockerfile                      # Build multi-stage servido via Nginx SPA
    ├── nginx.conf                      # Fallback SPA (/index.html)
    ├── public/assets/flixsearch-logo.svg
    └── src/
        ├── config/branding.ts          # Identidade visual e configuração Auth0
        ├── services/api.ts             # Cliente HTTP tipado com Bearer Token
        ├── components/                 # Header, SearchBar, ResultsToolbar, ResultsTable, IndexersPanel
        ├── App.tsx
        └── main.tsx
```

---

## Modos de Implantação (Completo vs. Lite)

| Recurso | Modo Completo (`docker-compose.yml`) | Modo Lite (`docker-compose.lite.yml`) |
| --- | --- | --- |
| **VPS recomendado** | 2 vCPU / 4 GB RAM / 40 GB SSD | 1 GB RAM / 30 GB disco (ex.: **GCP `e2-micro` Free Tier**) |
| **Prowlarr + Backend + Frontend + Nginx + Certbot** | Sim | Sim (com `mem_limit` ajustado) |
| **bitmagnet DHT Crawler + PostgreSQL 16** | Sim | Não (`BITMAGNET_ENABLED=false`) |
| **Uptime Kuma** | Sim (`status.*`) | Não |
| **Tráfego P2P DHT na nuvem** | Sim (porta `3334`) | Não (apenas HTTP/HTTPS) |

---

## Implantação em Produção (Passo a Passo)

### 1. Preparar o VPS (Ubuntu / Debian)

```bash
sudo apt update && sudo apt install -y git curl ca-certificates nano
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker $USER
```

### 2. Clonar o repositório e configurar o `.env`

```bash
sudo mkdir -p /opt/flixsearch && sudo chown -R $USER:$USER /opt/flixsearch
git clone https://github.com/Acarlosr/flixsearch.git /opt/flixsearch
cd /opt/flixsearch
cp .env.example .env && chmod 600 .env
nano .env
```

> **Atenção:** no `.env`, evite comentários inline na mesma linha de valores (ex.: escreva `AI_PROVIDER=openrouter` sem `# ...` na frente) e não deixe espaços sem aspas.

### 3. Configurar DNS e Firewall
- Crie registros DNS tipo **`A`** (ou use **DuckDNS** gratuito) apontando para o IP externo do VPS:
  - `FLIXSEARCH_DOMAIN` (ex.: `flixsearch.seudominio.com` ou `flixsearch.duckdns.org`)
  - `FLIXSEARCH_API_DOMAIN` (ex.: `api.flixsearch.seudominio.com` ou `flixsearch-acr.duckdns.org`)
  - `FLIXSEARCH_STATUS_DOMAIN` *(apenas no modo completo)*
- Libere as portas TCP **80** e **443** no firewall do provedor (no GCP: *Compute Engine → VM → Editar → Permitir tráfego HTTP e HTTPS*).

### 4. Subir os containers

**Opção A — Modo Lite (GCP `e2-micro` / 1 GB RAM):**
```bash
sudo ./scripts/setup-gcp-swap.sh
sudo docker compose -f docker-compose.lite.yml up -d --build
sudo ./scripts/init-letsencrypt.sh --lite
```

**Opção B — Modo Completo (VPS 4 GB+ RAM):**
```bash
sudo docker compose up -d --build
sudo ./scripts/init-letsencrypt.sh
./scripts/install-cron.sh
```

> Use `--staging` junto ao `init-letsencrypt.sh` na primeira tentativa se quiser validar o DNS sem consumir o limite de emissão do Let's Encrypt.

### 5. Conectar o Prowlarr
Como a porta `9696` fica vinculada apenas a `127.0.0.1` por segurança, acesse via túnel SSH a partir da sua máquina local:

```bash
ssh -L 9696:127.0.0.1:9696 usuario@IP_DO_VPS
```

1. Abra `http://localhost:9696` no navegador.
2. Adicione os indexadores desejados em **Indexers → Add Indexer**.
3. Copie a **API Key** em **Settings → General → Security**.
4. Cole em `PROWLARR_API_KEY=` no `.env` do VPS e reinicie o backend:
   ```bash
   # Modo Lite:
   sudo docker compose -f docker-compose.lite.yml up -d --force-recreate flixsearch-backend
   # Ou Modo Completo:
   sudo docker compose up -d --force-recreate flixsearch-backend
   ```

---

## Configuração do Auth0 + Google

1. **Criar Aplicação:** *Auth0 Dashboard → Applications → Create Application*
   - Nome: `FlixSearch Web` | Tipo: **Single Page Application**
   - **Allowed Callback URLs:** `https://<FLIXSEARCH_DOMAIN>/callback`
   - **Allowed Logout URLs:** `https://<FLIXSEARCH_DOMAIN>`
   - **Allowed Web Origins:** `https://<FLIXSEARCH_DOMAIN>`
2. **Criar API:** *Applications → APIs → Create API*
   - Nome: `FlixSearch API`
   - **Identifier (Audience):** `https://<FLIXSEARCH_API_DOMAIN>`
   - **Signing Algorithm:** `RS256`
3. **Login Social Google:** *Authentication → Social → Google*
   - Cole o `Client ID` e `Client Secret` criados no Google Cloud Console.
   - Authorized Redirect URI no Google: `https://<AUTH0_DOMAIN>/login/callback`
4. Preencha `AUTH0_*` e `VITE_AUTH0_*` no `.env` (com `AUTH0_DEV_BYPASS=false` e `NODE_ENV=production`) e faça rebuild do frontend/backend:
   ```bash
   sudo docker compose -f docker-compose.lite.yml up -d --build flixsearch-backend flixsearch-frontend
   ```

---

## Variáveis de Ambiente

| Variável | Padrão | Descrição |
| --- | --- | --- |
| `FLIXSEARCH_DOMAIN` | — | Domínio principal do frontend (ex.: `flixsearch.duckdns.org`) |
| `FLIXSEARCH_API_DOMAIN` | — | Domínio da API (ex.: `api.flixsearch.seudominio.com`) |
| `FLIXSEARCH_STATUS_DOMAIN` | `status.<domain>` | Domínio do Uptime Kuma (modo completo) |
| `CERTBOT_EMAIL` | — | E-mail para emissão e alertas do Let's Encrypt |
| `PROWLARR_URL` | `http://flixsearch-prowlarr:9696` | URL interna do Prowlarr |
| `PROWLARR_API_KEY` | `""` | Chave de API do Prowlarr |
| `BITMAGNET_ENABLED` | `true` | Ativa/desativa consultas ao bitmagnet (`false` no modo Lite) |
| `BITMAGNET_URL` | `http://flixsearch-bitmagnet:3333` | URL interna do bitmagnet |
| `POSTGRES_USER` / `PASSWORD` / `DB` | `flixsearch` | Credenciais do PostgreSQL (modo completo) |
| `BACKUP_RETENTION_DAYS` | `14` | Dias de retenção dos backups `.sql.gz` |
| `AUTH0_DOMAIN` / `AUDIENCE` | `""` | Tenant e Audience da API no Auth0 |
| `AUTH0_DEV_BYPASS` | `false` | Libera acesso sem JWT quando `NODE_ENV !== production` |
| `AI_PROVIDER` | `openrouter` | Provedor principal de IA: `9router`, `openrouter` ou `gemini` |
| `AI_FALLBACK_ORDER` | `9router,openrouter,gemini` | Ordem de fallback automático caso o provedor principal falhe |
| `NINEROUTER_API_URL` / `API_KEY` / `MODEL` | `ag/gemini-3-flash` | Endpoint (ex.: URL do Tunnel/Tailscale `/v1`), chave e modelo do 9Router |
| `OPENROUTER_API_URL` / `API_KEY` / `MODEL` | `openrouter/free` | Endpoint (`https://openrouter.ai/api/v1`), chave e modelo do OpenRouter |
| `GEMINI_API_KEY` / `MODEL` | `gemini-2.0-flash` | Credencial e modelo da Google Gemini API |
| `CORS_ORIGIN` | `http://localhost:5173` | Origens permitidas no CORS (separadas por vírgula) |
| `VITE_API_URL` | `""` | URL base da API injetada no build do frontend (vazio = mesma origem) |
| `VITE_AUTH0_DOMAIN` / `CLIENT_ID` / `AUDIENCE` | `""` | Variáveis públicas do Auth0 no build do frontend |

---

## Referência da API

Todas as rotas `/api/*` exigem `Authorization: Bearer <JWT>` (exceto quando `AUTH0_DEV_BYPASS=true` em desenvolvimento).

| Método | Rota | Proteção | Descrição |
| --- | --- | --- | --- |
| `GET` | `/health` | Pública | Status do serviço, provedor de IA e status do Auth0 |
| `GET` | `/api/me` | JWT Auth0 | Retorna `sub`, `email`, `name`, `permissions` e `scope` do token |
| `GET` | `/api/search?q=<termo>&category=<cat>&limit=<n>` | JWT Auth0 (`60/min`) | Busca agregada Prowlarr + bitmagnet. Categorias: `all`, `movies`, `tv`, `music`, `games`, `software`, `books` |
| `GET` | `/api/indexers` | JWT Auth0 (`60/min`) | Lista indexadores do Prowlarr e status do bitmagnet |
| `POST` | `/api/ai/classify` | JWT Auth0 (`10/min`) | Classifica até 25 itens com IA e retorna título limpo, qualidade, codec, idioma, score e flag `isLikelyFake` |

### Exemplo — `POST /api/ai/classify`

```json
{
  "items": [
    {
      "id": "prowlarr:1",
      "title": "Dune.Part.Two.2024.2160p.WEB-DL.x265",
      "size": 12400000000,
      "seeders": 320
    }
  ]
}
```

---

## Monitorização (Uptime Kuma)

No modo completo, acesse `https://<FLIXSEARCH_STATUS_DOMAIN>` (ou via túnel SSH `ssh -L 3001:127.0.0.1:3001 usuario@vps`) e cadastre os monitores internos:

| Serviço | Tipo | Alvo |
| --- | --- | --- |
| FlixSearch API | HTTP(s) | `http://flixsearch-backend:8080/health` |
| FlixSearch Web | HTTP(s) | `https://<FLIXSEARCH_DOMAIN>` |
| Prowlarr | HTTP(s) | `http://flixsearch-prowlarr:9696/ping` |
| bitmagnet | HTTP(s) | `http://flixsearch-bitmagnet:3333/status` |
| PostgreSQL | TCP Port | `flixsearch-postgres` porta `5432` |

---

## Backups e Restauração

Disponível no modo completo (PostgreSQL):

```bash
# Backup manual imediato (salva em backups/postgres/*.sql.gz com chmod 600)
./scripts/backup-postgres.sh

# Restaurar um backup específico (pede confirmação antes de sobrescrever)
./scripts/restore-postgres.sh backups/postgres/flixsearch_YYYYMMDD_HHMMSS.sql.gz

# Instalar agendamento automático (backup diário 03:00 + reload semanal do Nginx domingo 04:00)
./scripts/install-cron.sh
```

---

## Desenvolvimento Local e Testes

```bash
# 1. Backend (porta 8080)
cd backend
npm install
npm test        # Executa suíte Vitest + Supertest (8 testes)
npm run build   # Compila TypeScript para dist/
npm run dev     # Modo watch com tsx

# 2. Frontend (porta 5173 com proxy para /api e /health)
cd frontend
npm install
npm run build   # Valida tipos + gera bundle Vite
npm run dev     # Servidor de desenvolvimento
```

---

## Manutenção e Solução de Problemas

```bash
# Ver status e consumo de memória dos containers
sudo docker compose -f docker-compose.lite.yml ps
sudo docker stats --no-stream

# Acompanhar logs em tempo real
sudo docker compose -f docker-compose.lite.yml logs -f flixsearch-backend flixsearch-nginx

# Atualizar código a partir do GitHub e reconstruir
cd /opt/flixsearch
git pull origin main
sudo docker compose -f docker-compose.lite.yml up -d --build
```

- **`permission denied ... docker.sock`:** execute `newgrp docker` ou use `sudo docker compose ...`.
- **Erro 503 em `/api/*`:** o Auth0 ainda não foi configurado e `AUTH0_DEV_BYPASS` está `false` — preencha `AUTH0_DOMAIN` + `AUTH0_AUDIENCE` ou habilite `AUTH0_DEV_BYPASS=true` com `NODE_ENV=development` para testes.
- **Falha no Certbot:** confirme que os domínios já resolvem para o IP do VPS (`dig +short <dominio>`) e que as portas `80` e `443` estão abertas no firewall.

---

## Nota de Uso e Marca

O **FlixSearch** é um agregador de metadados self-hosted para uso pessoal. A identidade visual e o logotipo em `frontend/public/assets/flixsearch-logo.svg` são originais (paleta esmeralda `#10b981`), sem qualquer vínculo com marcas de streaming comerciais.
