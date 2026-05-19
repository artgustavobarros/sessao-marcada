# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
yarn dev          # Vite dev server on http://localhost:5173
yarn build        # tsc + vite build → dist/
yarn lint         # Biome check
yarn lint:fix     # Biome check --write
yarn preview      # Preview prod build
yarn test         # Vitest unit tests (run once)
```

## Environment

```bash
cp .env.example .env
```

Required vars: `VITE_API_URL` (API origin, no trailing slash), `VITE_WEB_URL`. Validated at startup via `@t3-oss/env-core` in `src/env.ts` — missing vars crash early with a clear message.

## Architecture

**Stack:** React 19, TanStack Router v1 (file-based), TanStack Query v5, Axios, Tailwind v4, Radix UI, Zod.

**Routing:** File-based via `@tanstack/router-plugin/vite`. Routes live in `src/routes/`. `routeTree.gen.ts` is auto-generated — never edit manually. Routes: `/` (landing), `/events` (list), `/events/new` (create), `/events/$slug` (detail).

**API layer (`src/lib/api.ts`):** Single `axios` instance with `VITE_API_URL` as `baseURL`. All calls go through `apiFetch<T>()` which wraps errors into `ApiError` (from `src/lib/api-errors.ts`). The `api` object is the only public interface — don't call axios directly.

**Data fetching:** TanStack Query. Query client configured in `src/lib/query-client.ts`. Cache management helpers in `src/lib/event-query-cache.ts`. Mutations in `src/lib/event-mutations.ts`.

**Forms:** `react-hook-form` + `@tanstack/react-form` + Zod validation. Form schemas in `src/lib/event-form-validation.ts`.

**UI components:** Radix UI primitives wrapped in `src/components/ui/`. Use `cn()` from `src/lib/utils.ts` (clsx + tailwind-merge) for class merging. Icons from `lucide-react`.

**Auth:** `AuthProvider` (in `src/lib/auth-context.tsx`) wraps the app, fetches current user on mount, exposes `useAuth()`. Logout clears both user state and the entire Query cache.

**Path alias:** `@/` maps to `src/`.
