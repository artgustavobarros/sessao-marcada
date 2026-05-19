# Sessão Marcada

Group scheduling app. Create an event, share the link, participants mark their availability, and the app finds the best time for everyone.

## Apps

| App | Stack | Description |
|-----|-------|-------------|
| `apps/api` | NestJS, Drizzle ORM, PostgreSQL | REST API |
| `apps/web` | React 19, TanStack Router/Query, Tailwind v4 | SPA frontend |

## Prerequisites

- Node.js 24+
- Yarn 1.22+
- Docker + Docker Compose

## Local development

```bash
# Install dependencies
yarn install

# Start full stack (API + web + Postgres)
cd apps/api && docker compose up --build
```

Or run each app individually — see [`apps/api/README.md`](apps/api/README.md) and [`apps/web/README.md`](apps/web/README.md).

## Environment variables

Copy the example file and fill in the values:

```bash
cp .env.example .env
```

| Variable | Description |
|----------|-------------|
| `PORT` | API port (default `3001`) |
| `ARCHIVE_EVENT_PASSWORD` | Password required to archive an event |
| `FRONTEND_URL` | Frontend origin for CORS |
| `USER_ACCESS_TOKEN_SECRET` | JWT access token secret (min 32 chars) |
| `USER_ACCESS_TOKEN_TTL_SECONDS` | Access token expiry in seconds |
| `USER_REFRESH_TOKEN_SECRET` | JWT refresh token secret (min 32 chars) |
| `USER_REFRESH_TOKEN_TTL_SECONDS` | Refresh token expiry in seconds |
| `NODE_ENV` | `production` in prod |
| `VITE_API_URL` | API origin baked into the web bundle at build time |
| `VITE_WEB_URL` | Web origin baked into the web bundle at build time |

## Production deployment (Docker + Traefik)

Requires a running Traefik instance with a `traefik-proxy` external network on the host.

```bash
# 1. Create the network if it doesn't exist yet
docker network create traefik-proxy

# 2. Set up environment
cp .env.example .env
# Edit .env with real secrets and URLs

# 3. Build and start
docker compose up -d --build
```

Services:
- **web** → `https://sessao-marcada.artbarros.tech`
- **api** → `https://api.sessao-marcada.artbarros.tech`
- **db** → internal Postgres (not exposed publicly)

Database migrations run automatically on API container startup.

## Project structure

```
sessao-marcada/
├── apps/
│   ├── api/          # NestJS REST API
│   └── web/          # React SPA
├── docker-compose.yml
├── .env.example
├── package.json      # Yarn workspaces root
└── turbo.json        # Turborepo build pipeline
```
