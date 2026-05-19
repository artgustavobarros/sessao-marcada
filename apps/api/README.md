# API

Standalone NestJS backend with database ownership.

## Setup

```bash
yarn install
cp .env.dev.example .env.dev
cp .env.test.example .env.test
```

## Run locally

```bash
yarn db:generate
yarn db:migrate
yarn start:dev
```

`yarn start:dev`, `yarn db:migrate`, and `yarn db:reset` load `.env.dev`.
`yarn test:int`, `yarn test:e2e`, and `yarn db:migrate:test` / `yarn db:reset:test` load `.env.test`.

## Run with Docker

```bash
docker compose up --build
```

The Compose stack uses one PostgreSQL server with two databases:

- `sessao_marcada_dev` for the API container
- `sessao_marcada_test` for integration and e2e tests

If you are adopting the new init script with an existing Postgres volume, recreate the volume once:

```bash
docker compose down -v
docker compose up --build
```

## Verify

```bash
yarn lint
yarn quality:check
yarn test
yarn test:int
yarn test:e2e
yarn build
```

`yarn test`, `yarn test:int`, and `yarn test:e2e` now run through Vitest projects.
`yarn quality:check` and `yarn quality:fix` run Ultracite checks without colliding with Yarn Classic's built-in `yarn check` command.

When running integration or e2e tests from the host machine, make sure `.env.test` points at a reachable PostgreSQL test database. The example file uses `localhost` for host-side runs, while the Docker Compose network uses the `postgres` service hostname.
# api-sessao-marcada
