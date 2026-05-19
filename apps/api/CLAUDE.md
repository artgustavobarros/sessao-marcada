# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
# Dev
yarn start:dev          # watch mode
yarn docker:dev         # full stack via Docker Compose

# Build
yarn build              # nest build -p tsconfig.build.json

# Lint / quality
yarn lint               # Biome check
yarn lint:fix           # Biome auto-fix
yarn quality:check      # Ultracite check
yarn quality:fix        # Ultracite fix

# Tests
yarn test               # unit (vitest --project unit)
yarn test:int           # integration (requires .env.test + live PostgreSQL)
yarn test:e2e           # e2e (same requirement)

# Run a single test file
yarn vitest run --project unit tests/unit/path/to/file.spec.ts

# Database
yarn db:generate        # drizzle-kit generate (after schema change)
yarn db:migrate         # apply migrations to dev DB
yarn db:migrate:test    # apply migrations to test DB (APP_ENV=test)
yarn db:reset           # wipe + re-seed dev DB
yarn db:reset:test      # wipe + re-seed test DB
```

## Environment

Three required env vars (validated at startup via `@t3-oss/env-core` + Zod in `src/env.ts`):

| Variable | Description |
|---|---|
| `DATABASE_URL` | PostgreSQL connection URL |
| `PORT` | HTTP port (default `3001`) |
| `ARCHIVE_EVENT_PASSWORD` | Password required to archive an event |

Copy `.env.dev.example` → `.env.dev` and `.env.test.example` → `.env.test` to get started.

Integration and e2e tests read `.env.test`. The Docker Compose stack auto-creates both `sessao_marcada_dev` and `sessao_marcada_test` databases via `docker/postgres/init/`.

## Architecture

Clean / DDD layering inside each NestJS feature module. Currently one feature: `src/events/`.

```
src/events/
  domain/          # Entity, value objects, IEventRepository interface, domain types
  application/     # One folder per use case: DTO + errors + use-case class
  infrastructure/  # DrizzleEventRepository (implements IEventRepository)
  presentation/    # NestJS controller, Zod validation pipe
  events.module.ts # Wires all providers; use cases are instantiated manually via useFactory
```

**Key conventions:**
- `IEventRepository` is injected via the `EVENT_REPOSITORY` Symbol token (defined in `domain/event.repository.ts`).
- Use cases are plain classes (no `@Injectable`). They receive the repository via constructor and are wired in `EventsModule.providers` using `useFactory`.
- Atomic repository methods (`createAtomic`, `acceptInviteAtomic`, `archiveActiveById`) must guarantee serializable isolation — this constraint is documented in the interface and must be preserved in any implementation.
- Value objects live in `domain/*.value-object.ts`; they validate their own invariants at construction time.
- Drizzle schema (table definitions) lives in `infrastructure/drizzle/event.schema.ts`. After modifying it, run `yarn db:generate` then `yarn db:migrate`.

## Test layout

```
tests/
  unit/          # *.spec.ts — pure domain/application logic, no DB
  integration/   # *.integration.spec.ts — hits real PostgreSQL via .env.test
  e2e/           # *.e2e.spec.ts — full HTTP stack via supertest
```

Integration and e2e run with `maxWorkers: 1` and a 30s timeout. The `vitest.setup-env.ts` setup file loads `.env.test` before each suite.
