# Anti-Platform

pnpm monorepo for a conceptual “anti-platform” product: a **marketing site**, an authenticated **dashboard**, an **Express JSON API**, and a **dev-only mockup sandbox**—with PostgreSQL, Drizzle, OpenAPI-driven codegen, vault/attention/marketplace/wallet domains, and Replit-oriented deployment hooks.

## What it does

- **`artifacts/anti-platform`**: public landing (marketing + legal routes referenced in runbooks).
- **`artifacts/dashboard`**: authenticated product UI mounted at base path `/app/` in production builds (Vite resolves `BASE_PATH`; dev requires `PORT` + `BASE_PATH`).
- **`artifacts/api-server`**: REST API under `/api`, including health/readiness, versioning, waitlist, users, encrypted vault connections (with OAuth-style integrations for gmail/github/discord when available), attention pricing rules and charges, marketplace listings and sales, agent preference documents, wallet/earnings/payouts, and aggregated dashboard stats.
- **`artifacts/mockup-sandbox`**: design preview only; excluded from production deploy (no production service block per `replit.md`).
- **`lib/db`**: Drizzle schemas, migrations, encryption helpers (`DATA_ENCRYPTION_KEY`), pool tuning via env vars documented in `lib/db/src/index.ts`.

See **`replit.md`** for workspace conventions, commands, Knip/deployment notes, and smoke-test wiring.

## Tech stack

- **Runtime**: Node.js 24, TypeScript 5.9, pnpm workspaces.
- **API**: Express 5, Zod validation, Orval-generated `lib/api-client-react` + `lib/api-zod` from `lib/api-spec/openapi.yaml`.
- **Database**: PostgreSQL, Drizzle ORM, `drizzle-kit push` / migrations.
- **Web**: Vite, React, Tailwind CSS 4, Radix/shadcn-style UI kit, Playwright e2e (`e2e/`, `pnpm smoke`).
- **Observability**: Sentry (`SENTRY_DSN` in production), Pino with optional log shipping (`LOG_DESTINATION_URL` + `LOG_DESTINATION_TOKEN`).

## Project structure

| Path | Role |
|------|------|
| `artifacts/anti-platform/` | Landing SPA (`/` in prod build). |
| `artifacts/dashboard/` | Dashboard SPA (`/app/` in prod build). |
| `artifacts/api-server/` | API + `build.mjs` (writes `dist/release.json`). |
| `artifacts/mockup-sandbox/` | Dev-only mockups (`/__mockup`). |
| `lib/api-spec/` | OpenAPI source; `pnpm --filter @workspace/api-spec run codegen`. |
| `lib/db/` | Schema, migrations, `pnpm --filter @workspace/db run push`. |
| `docs/runbooks/` | Launch checklist, deployment, incidents (`launch-checklist.md` lists production secrets). |

## Setup and installation

```bash
pnpm install
pnpm --filter @workspace/db run push
```

Regenerate clients after changing OpenAPI:

```bash
pnpm --filter @workspace/api-spec run codegen
```

Repository scripts (from root):

- `pnpm run typecheck` — full typecheck
- `pnpm -r --if-present run build` — build shippable artifacts
- `pnpm run lint:dead` — Knip audit (must pass in CI)
- `pnpm --filter @workspace/api-server run dev` — API dev workflow
- `pnpm smoke` / `pnpm smoke:staging` / `pnpm smoke:prod` — Playwright smoke (see `package.json` and `replit.md`)

## Environment variables

### API server (`artifacts/api-server/src/lib/env.ts`)

Always required:

| Variable | Description |
|----------|-------------|
| `PORT` | HTTP listen port as a string (validated as positive integer). |
| `DATABASE_URL` | PostgreSQL connection string. |

Common optional / operational:

| Variable | Description |
|----------|-------------|
| `NODE_ENV` | `development`, `test`, or `production`. |
| `LOG_LEVEL` | Pino level. |
| `WEB_ORIGINS` | Comma-separated browser origins for CORS. **At least one origin required in production.** |
| `BODY_LIMIT` | JSON body limit (default `100kb`). |
| `TRUST_PROXY` | Express trust proxy hint when behind a load balancer. |
| `SENTRY_DSN` | Sentry DSN (URL). **Required non-empty in production** per boot validator. |
| `RELEASE_VERSION`, `RELEASE_SHA`, `RELEASE_BUILT_AT` | Build metadata (also baked into `dist/release.json` by `build.mjs`). |
| `LOG_DESTINATION_URL` | HTTPS log sink; if set, **`LOG_DESTINATION_TOKEN` is required**. |
| `LOG_DESTINATION_TOKEN` | Bearer token for log shipper. |
| `RATE_LIMIT_DISABLED` | `true` / `false` (string enum). |

**Production secrets** (also listed in `docs/runbooks/launch-checklist.md` table A; boot checks `DATA_ENCRYPTION_KEY` and `SENTRY_DSN`):

| Variable | Description |
|----------|-------------|
| `DATA_ENCRYPTION_KEY` | AES-256 key (base64 or hex, 32 bytes) for vault encryption (`lib/db/src/encryption.ts`). |

Launch checklist also mentions optional Stripe keys when wallet integrations are live (`STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`).

### Database package (`lib/db/src/index.ts`)

Optional tuning (defaults exist): `DATABASE_POOL_MAX`, `DATABASE_POOL_IDLE_MS`, `DATABASE_CONNECT_TIMEOUT_MS`, `DATABASE_EXHAUSTION_WATCH_MS`, `DB_ROW_SCOPE_GUARD`, `TEST_MIGRATIONS_SCHEMA`.

### Frontends (dev)

- **`artifacts/anti-platform`** and **`artifacts/dashboard`**: `vite dev` requires **`PORT`** and **`BASE_PATH`** (dashboard config defaults `BASE_PATH` to `/app/` outside strict dev paths—see each `vite.config.ts`).
- **`artifacts/mockup-sandbox`**: `PORT` and `BASE_PATH` required in dev (same pattern as other Replit artifacts).

### E2E / smoke

`playwright.config.ts` and `e2e/smoke.spec.ts` use `SMOKE_BASE_URL`, `SMOKE_LANDING_URL`, `SMOKE_DASHBOARD_URL`, `E2E_API_PORT`, `E2E_ANTI_PORT`, `E2E_DASH_PORT`, `E2E_API_PROXY`, `CI`, etc., as applicable.

## How to run

**API** (from root):

```bash
pnpm --filter @workspace/api-server run dev
```

(Align `PORT` and `DATABASE_URL` with your environment.)

**Landing** (strict dev — set env first):

```powershell
$env:PORT="19777"; $env:BASE_PATH="/"; pnpm --filter @workspace/anti-platform run dev
```

**Dashboard**:

```powershell
$env:PORT="23183"; $env:BASE_PATH="/app/"; pnpm --filter @workspace/dashboard run dev
```

Production-style static serve uses `pnpm run build` at the repo level; the deploy router serves built assets per `replit.md`.

## Features (from code and OpenAPI)

- Waitlist signup (`POST /api/waitlist`).
- User CRUD and `GET /api/me` demo user surface.
- **Vault**: connection CRUD, OAuth integration catalog, connect/sync flows, activity feed, delete with revocation metadata.
- **Attention**: rules CRUD, earnings series, record advertiser charges (credits wallet).
- **Marketplace**: listings CRUD, record sales (credits wallet).
- **Agent preferences**: create (409 if exists), read, put update, delete.
- **Wallet**: balance snapshot, earning events, payouts, connect/disconnect payout method.
- **Dashboard**: aggregated vault / attention / marketplace summary.
- **Ops**: `GET /api/healthz`, `GET /api/readyz` (readiness), `GET /api/version` (release metadata).

## API routes

All paths below are prefixed with **`/api`** in production.

| Method | Path | Purpose |
|--------|------|---------|
| GET | `/healthz` | Liveness |
| GET | `/readyz` | Readiness (DB/upstream checks) |
| GET | `/version` | Release version / SHA / build time |
| POST | `/waitlist` | Join waitlist |
| GET | `/me` | Current demo user |
| GET | `/users` | List users |
| POST | `/users` | Create user |
| GET | `/users/{id}` | Get user |
| PATCH | `/users/{id}` | Update user |
| DELETE | `/users/{id}` | Delete user |
| GET | `/vault/connections` | List vault connections |
| POST | `/vault/connections` | Create connection |
| GET | `/vault/connections/{id}` | Get connection |
| PATCH | `/vault/connections/{id}` | Update connection |
| DELETE | `/vault/connections/{id}` | Delete + revocation info |
| GET | `/vault/integrations` | Integration availability |
| POST | `/vault/integrations/{provider}/connect` | OAuth connect (`gmail`, `github`, `discord`) |
| POST | `/vault/connections/{id}/sync` | Re-sync connection |
| GET | `/vault/activity` | Vault activity stream |
| GET | `/attention/rules` | List attention rules |
| POST | `/attention/rules` | Create rule |
| GET | `/attention/rules/{id}` | Get rule |
| PATCH | `/attention/rules/{id}` | Update rule |
| DELETE | `/attention/rules/{id}` | Delete rule |
| GET | `/attention/earnings` | Earnings time series |
| POST | `/attention/rules/{id}/charges` | Record charge → earning |
| GET | `/marketplace/listings` | List listings |
| POST | `/marketplace/listings` | Create listing |
| GET | `/marketplace/listings/{id}` | Get listing |
| PATCH | `/marketplace/listings/{id}` | Update listing |
| DELETE | `/marketplace/listings/{id}` | Delete listing |
| POST | `/marketplace/listings/{id}/sales` | Record sale → earning |
| GET | `/agent/preferences` | Get agent preferences |
| POST | `/agent/preferences` | Create preferences |
| PUT | `/agent/preferences` | Replace preferences |
| DELETE | `/agent/preferences` | Delete preferences |
| GET | `/wallet` | Wallet + payout method |
| GET | `/wallet/events` | Earning events |
| GET | `/wallet/payouts` | Payout history |
| POST | `/wallet/payouts` | Request payout |
| POST | `/wallet/payout-method` | Connect payout method |
| DELETE | `/wallet/payout-method` | Disconnect payout method |
| GET | `/dashboard/summary` | Aggregate stats |

Additional internal/test-only routes may exist (e.g. Sentry test hooks mentioned in runbooks); rely on `artifacts/api-server/src/routes` for the exhaustive list.

## Documentation

- **`replit.md`** — workspace overview and deployment.
- **`docs/runbooks/launch-checklist.md`** — production secrets and cutover gates.
