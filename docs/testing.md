# Testing

The Anti-Platform monorepo ships three layers of automated tests, all of them gated by CI:

| Layer                     | Tool             | Where                                         | What it covers                                                                                                                              |
| ------------------------- | ---------------- | --------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit                      | Vitest           | `artifacts/api-server/tests/unit/`            | Pure helpers (`respond`, `encryption`).                                                                                                     |
| Integration               | Vitest+Supertest | `artifacts/api-server/tests/integration/`    | Every Express router, hitting the real Postgres schema. Exercises happy paths, validation 400s, and 404 boundaries for the full route tree. |
| OpenAPI contract          | Vitest           | `artifacts/api-server/tests/contract/`        | Loads `lib/api-spec/openapi.yaml` and validates representative responses (success bodies for every router, plus the agent CRUD 404/201/200 set) against the spec via `openapi-response-validator`. |
| End-to-end                | Playwright       | `e2e/`                                        | Boots `api-server`, `anti-platform`, and `dashboard` together and drives them through Chromium (waitlist signup, dashboard render).         |

## Quickstart

```bash
# 1. Unit + integration + contract — needs a Postgres reachable via DATABASE_URL.
pnpm test

# 2. The same with coverage report (HTML + lcov in artifacts/api-server/coverage).
pnpm --filter @workspace/api-server run test:coverage

# 3. End-to-end. Boots all three services, then drives Chromium.
pnpm exec playwright install --with-deps chromium    # one-time
pnpm run test:e2e
```

`pnpm test` walks the workspace and runs every package's `test` script (`pnpm -r --if-present run test`), so adding a new package with a `test` script lights it up automatically.

## Configuration knobs

| Variable               | Purpose                                                                                                       | Default                |
| ---------------------- | ------------------------------------------------------------------------------------------------------------- | ---------------------- |
| `DATABASE_URL`         | Postgres the api-server tests truncate and seed against. **Use a throwaway DB.**                              | (required)             |
| `DATA_ENCRYPTION_KEY`  | 32-byte AES key (base64). The test setup pins a deterministic key so encryption round-trips are reproducible. | pinned in `tests/setup.ts` |
| `RATE_LIMIT_DISABLED`  | Skip the Postgres-backed limiter so tests can hit the same route N times without burning the budget.          | `true` in tests        |
| `E2E_API_PORT`         | Port the api-server binds to during e2e.                                                                       | `8080`                 |
| `E2E_ANTI_PORT`        | Port the anti-platform Vite dev server binds to during e2e.                                                    | `19777`                |
| `E2E_DASH_PORT`        | Port the dashboard Vite dev server binds to during e2e.                                                        | `23183`                |
| `E2E_API_PROXY`        | When set on a Vite dev server, `/api/*` is proxied to this URL. The Playwright config wires this automatically.| _unset_ (no proxy)     |

## Test database conventions

Tests share a single Postgres instance and serialize file execution (`fileParallelism: false` + `forks.singleFork: true` in `vitest.config.ts`). Between tests, `tests/helpers/db.ts#resetDb()` issues `TRUNCATE … RESTART IDENTITY CASCADE` against every user-data table so each test starts from a deterministic empty state.

Each integration test that needs a current user calls `seedDemoUser()` in its `beforeEach`, which mirrors how `getDemoUserId()` resolves "the current user" in production code (oldest live `users` row).

## Coverage gate

Vitest enforces coverage thresholds against `artifacts/api-server/src/**`:

- **lines: 70%**
- **functions: 70%**
- **branches: 60%**
- **statements: 70%**

These exclude the bootstrap (`src/index.ts`), the typed env shim (`src/types/**`), and observability bootstrap (`src/lib/sentry.ts`, `src/lib/logger.ts`) — these are exercised by smoke and integration runs but contain unreachable branches under `NODE_ENV=test`. The coverage HTML report is uploaded as a CI artifact (`api-server-coverage`).

## CI gates (`.github/workflows/ci.yml`)

Three jobs gate every PR:

1. **`static`** — `pnpm typecheck`, `pnpm lint:dead` (knip), `pnpm audit:prod` (moderate+ severity in production deps).
2. **`test`** — Spins up Postgres 16 as a service container, runs migrations, then runs the full Vitest suite *and* the coverage gate.
3. **`e2e`** — After `test` is green, installs Chromium and runs Playwright with the chained webServer config. The HTML report is uploaded as `playwright-report`.

A failing audit, knip dead-code finding, type error, missing coverage threshold, or e2e regression all block merge.

## Troubleshooting

- **`DATABASE_URL must be set for tests`** — provision a Postgres (e.g. via `createPostgresqlDatabase` in this workspace, or a local docker-compose) and export `DATABASE_URL` before running `pnpm test`.
- **`duplicate key value violates unique constraint "users_email_live_idx"`** — your tests are racing against another writer. Vitest is configured to serialize files; if you've added a parallel runner outside Vitest, give it its own DB.
- **Playwright webServer times out** — check `DATABASE_URL` is exported in your shell; the api-server health check at `/api/healthz` will not pass without it.
- **Contract test fails on a route you just added** — regenerate the spec with `pnpm --filter @workspace/api-spec run codegen` and add a representative case to `tests/contract/openapi.test.ts`.
