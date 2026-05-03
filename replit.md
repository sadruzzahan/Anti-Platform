# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Each package manages its own dependencies.

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod (`zod/v4`), `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle for the API; Vite for the web artifacts)

## Artifacts

| Artifact                    | Kind   | Path     | Ships to prod | Notes                                      |
| --------------------------- | ------ | -------- | ------------- | ------------------------------------------ |
| `artifacts/anti-platform`   | web    | `/`      | yes           | Marketing landing + legal pages            |
| `artifacts/dashboard`       | web    | `/app/`  | yes           | Authenticated product UI                   |
| `artifacts/api-server`      | api    | `/api`   | yes           | Express API, JSON only                     |
| `artifacts/mockup-sandbox`  | design | `/__mockup` | **no**     | Dev-only canvas/preview surface; has no `build` script and no `[services.production]` block in its `artifact.toml`, so the production deploy router skips it. |

## Dev vs Prod

- **Dev** — every artifact runs as its own workflow (see "Configured Workflows" in the project view). Each web artifact's vite dev server requires `PORT` and `BASE_PATH`, which the workflow harness injects so the iframe preview lines up. The `mockup-sandbox` workflow only runs in dev.
- **Prod** — the deploy router routes the four production artifacts above. `artifacts/mockup-sandbox` is excluded. `vite build` and `vite preview` for both web artifacts run with sensible defaults (`/` or `/app/` base, ephemeral port) and do not require any env vars, so CI and the deploy pipeline build cleanly without dev-only configuration.
- **Port mappings** are declared in `.replit`, which is platform-owned and cannot be edited from agent tools. The sandbox is excluded by the deploy router, not by removing its port; the documented dev-only status above is the authoritative source.

## Key Commands

- `pnpm run typecheck` — full typecheck across all packages
- `pnpm -r --if-present run build` — build every artifact (skips mockup-sandbox automatically)
- `pnpm run lint:dead` — Knip dead-code & dead-deps audit; must exit 0
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- `pnpm --filter @workspace/api-server run dev` — run the API server locally

## Conventions

- The shadcn `components/ui/**` directories are treated as a UI kit: every named export is part of the public surface and Knip is configured to ignore unused-export warnings inside those directories. Genuinely dead exports outside `components/ui` must be removed, not ignored.
- `lib/api-spec` (the OpenAPI source) and `artifacts/mockup-sandbox` (dev-only) are excluded from Knip via `ignoreWorkspaces`.
- CSS-imported Tailwind plugins (`@tailwindcss/typography`, `tw-animate-css`) and Tailwind itself are listed in `ignoreDependencies` for the artifacts that use them, since Knip can't see CSS `@import` / `@plugin` references.

See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details.
