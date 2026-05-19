# Web

Standalone TanStack frontend.

## Setup

```bash
yarn install
cp .env.example .env
```

Set `VITE_API_URL` to the API origin. The documented API paths are rooted at
that origin, for example `/events` and `/events/{id}`.

## Run locally

```bash
yarn dev
```

## Deploy on Vercel

This app deploys to Vercel as a static Vite SPA. The repository includes
`vercel.json` so Vercel uses these project settings:

- Framework Preset: `Vite`
- Build Command: `yarn build`
- Output Directory: `dist`

Configure these Vercel environment variables before deploying:

- `VITE_API_URL`: API origin, without a trailing `/api` path.
- `VITE_WEB_URL`: public web origin for the deployed frontend.
- `VITE_API_TOKEN`: frontend API token value expected by the backend.

The Vercel config also rewrites frontend routes to `/index.html` so direct
visits and refreshes on TanStack Router routes resolve through the SPA.

## Run with Docker Compose

Optional local env file:

```bash
cp .env.example .env
```

Development container:

```bash
docker compose up --build web-dev
```

This starts Vite on `http://localhost:5173` using the `dev` target from the existing `Dockerfile`, mounts the current working tree into the container, and keeps dependencies in a named Docker volume at `/app/node_modules`.

Production-style preview:

```bash
docker compose --profile preview up --build web-preview
```

This starts the Nginx-backed `prod` target on `http://localhost:8080`.

- If `.env` is present, the development container reads it from the mounted working tree just like the local `yarn dev` workflow.
- `VITE_API_URL` must point to the API origin, without a trailing `/api` path.
- This compose setup is intentionally limited to local development and static frontend preview. It does not manage SSL, public ingress, or cross-service routing.
- If the app will later sit behind Traefik, keep those edge concerns in that future infrastructure change rather than expanding this compose file.

## Verify

```bash
yarn lint
yarn build
```
# web-sessao-marcada
