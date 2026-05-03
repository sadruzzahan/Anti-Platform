# Launch Checklist — Anti-Platform Production

Every line in this checklist is **merge-blocking** for the launch PR. Sign
off in the launch PR description by ticking the box and naming who
verified it. Anything skipped requires an explicit risk-accept comment
from on-call lead.

> Source of truth. Other runbooks reference this file by name; if you
> rename it, grep the repo first.

---

## 1. Code & build

- [ ] CI is green on `main` for the SHA being deployed
  (typecheck + lint:dead + test + e2e + audit:prod).
- [ ] `pnpm run build` produces `artifacts/api-server/dist/release.json`
  with non-`unknown` `version`, `sha`, `builtAt`.
- [ ] `GET /api/version` against staging returns the same SHA as the
  deployed git commit.

## 2. Required production secrets

Two categories. The boot-time validator in
`artifacts/api-server/src/lib/env.ts` enforces "operator-provided
secrets" (table A); a contract test
(`tests/contract/launch-checklist.test.ts`) parses **this file** and
fails CI if the validator's required list drifts from table A.

### A. Operator-provided secrets (Replit deploy secrets)

| Secret | Purpose |
|---|---|
| `DATABASE_URL` | Postgres connection string |
| `DATA_ENCRYPTION_KEY` | AES-GCM key for vault payloads (base64, 32 bytes) |
| `WEB_ORIGINS` | Comma-sep list of allowed CORS origins (apex + dashboard + buyer + admin) |
| `SENTRY_DSN` | Production Sentry project DSN |

### B. Build-pipeline injected metadata (NOT operator secrets)

Written by `artifacts/api-server/build.mjs` into `dist/release.json`
and read at runtime by `lib/release.ts`. CI must run the build with
`RELEASE_VERSION` / `RELEASE_SHA` exported, or with a real `.git`
checkout so the build script can derive them.

| Field | Source |
|---|---|
| `version` | `RELEASE_VERSION` env, else `git describe --tags --always --dirty`, else short SHA |
| `sha` | `RELEASE_SHA` env, else `GITHUB_SHA`, else `git rev-parse HEAD` |
| `builtAt` | wall clock at build time |

The smoke suite asserts `/api/version` returns no `"unknown"` values
in deployed builds — that's the gate.

### C. Optional / feature-flagged

| Secret | Purpose |
|---|---|
| `LOG_DESTINATION_URL` *(scaffold — pino transport not yet wired)* | HTTPS endpoint for shipped pino logs |
| `LOG_DESTINATION_TOKEN` *(required if URL is set; boot fails otherwise)* | Bearer token for log shipper |
| `STRIPE_SECRET_KEY` *(when wallet ships)* | Stripe Connect server-side key |
| `STRIPE_WEBHOOK_SECRET` *(when wallet ships)* | Webhook-signature secret |

> **Log shipping status:** the env-validator above accepts and pairs
> these vars, but `lib/logger.ts` does not yet attach an HTTP transport
> — pino still emits to stdout where the platform's log capture picks it
> up. The transport is queued as its own task; do not set
> `LOG_DESTINATION_URL` in production until that lands or logs will
> appear shipped (boot succeeds) without actually being delivered.

**Verification:** `curl https://api.anti-platform.example/api/healthz`
must return 200 within 30 s of deploy.

## 3. Custom domains & TLS

- [ ] Apex (`anti-platform.example`) → landing (`artifacts/anti-platform`)
- [ ] `app.anti-platform.example` → dashboard (`artifacts/dashboard`)
- [ ] `buyer.anti-platform.example` → buyer portal *(deferred to Task #20)*
- [ ] `admin.anti-platform.example` → admin back-office, IP-allow-listed
  to on-call NAT *(deferred to Task #21)*
- [ ] `www.anti-platform.example` → 301 to apex
- [ ] HTTPS auto-provisioned (LetsEncrypt via Replit) for every host
- [ ] HSTS header present on every response (`max-age=31536000;
  includeSubDomains`)

## 4. Legal & compliance

- [ ] `/legal/terms` reachable on the landing
- [ ] `/legal/privacy` reachable on the landing
- [ ] ToS-acceptance flag stored on the user record at signup
- [ ] DPA template attached to every signed buyer contract *(Task #20)*

## 5. Observability

- [ ] Sentry receives a test error from production (`POST /api/_sentry-test`
  during launch window only; remove the route after verification).
- [ ] Sentry release tag matches `/api/version`'s SHA.
- [ ] Pino JSON logs visible in the configured aggregator within 60 s.
- [ ] Status page (`status.anti-platform.example`) is reading the
  `/api/readyz` endpoint and is currently green.

## 6. Tests & safety nets

- [ ] `pnpm test` green on launch SHA.
- [ ] `pnpm test:e2e` green against **staging** within the last 24 h.
- [ ] `pnpm smoke:staging` green within the last hour.
- [ ] Manual smoke of every revenue flow: waitlist signup, vault connect,
  attention rule create, marketplace listing create, payout connect.
- [ ] DB backup taken within the last 24 h and verified by a test
  restore on staging (see `db-restore.md`).

## 7. Post-deploy

- [ ] `pnpm smoke:prod` green within 5 minutes of cutover.
- [ ] Sentry error rate < 1 % over the 30-minute soak window.
- [ ] On-call lead names the rollback SHA in the launch PR.

---

If any box is unchecked at deploy time, **do not cut over**. Either fix
the gap or open an explicit risk-accept comment from on-call lead.
