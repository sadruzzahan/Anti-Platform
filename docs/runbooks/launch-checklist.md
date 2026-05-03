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
| `LOG_DESTINATION_URL` | HTTPS NDJSON endpoint for shipped pino logs |
| `LOG_DESTINATION_TOKEN` | Bearer token for log shipper *(required if URL is set; boot fails otherwise)* |
| `STRIPE_SECRET_KEY` *(when wallet ships)* | Stripe Connect server-side key |
| `STRIPE_WEBHOOK_SECRET` *(when wallet ships)* | Webhook-signature secret |

> **Log shipping behavior:** when `LOG_DESTINATION_URL` is set,
> `lib/logger.ts` attaches a multistream HTTP shipper that POSTs
> NDJSON-encoded log lines (batched up to 32 KB / 2 s) to the
> destination with `Authorization: Bearer <LOG_DESTINATION_TOKEN>`.
> stdout still receives every log line as the durable backstop, so a
> flaky shipper never silently drops logs.

**Verification:** `curl https://api.anti-platform.example/api/healthz`
must return 200 within 30 s of deploy.

## 3. Custom domains & TLS

This task (#22) gates only the surfaces that ship in v1: the apex
landing, the authenticated dashboard, and the API. The buyer portal
and admin back-office are owned by Tasks #20 and #21 respectively;
their custom-domain rows are listed here as forward-looking
checkboxes that those tasks must tick before THEIR launch.

### Required for v1 cutover

- [ ] Apex (`anti-platform.example`) → landing (`artifacts/anti-platform`)
- [ ] `app.anti-platform.example` → dashboard (`artifacts/dashboard`)
- [ ] `api.anti-platform.example` → API server
- [ ] `www.anti-platform.example` → 301 to apex
- [ ] HTTPS auto-provisioned (LetsEncrypt via Replit) for every host above
- [ ] HSTS header present on every response (`max-age=31536000;
  includeSubDomains`)

### Forward-looking (NOT v1 blockers — owned by other tasks)

- [ ] `buyer.anti-platform.example` → buyer portal *(Task #20 will tick)*
- [ ] `admin.anti-platform.example` → admin back-office, IP-allow-listed
  to on-call NAT *(Task #21 will tick)*

## 4. Legal & compliance

- [ ] `/legal/terms` reachable on the landing
- [ ] `/legal/privacy` reachable on the landing
- [ ] ToS-acceptance flag stored on the user record at signup
- [ ] DPA template attached to every signed buyer contract *(Task #20)*

## 5. Observability

- [ ] Sentry receives a test error from production (`POST /api/_sentry-test`
  during launch window only; remove the route after verification).
- [ ] Sentry release tag matches `/api/version`'s SHA. Implementation:
  `lib/sentry.ts` reads `getRelease().sha`; `/api/version` reads from
  the same source. The drift gate test
  (`tests/contract/launch-checklist.test.ts`) catches future drift.
- [ ] Pino JSON logs visible in the configured aggregator within 60 s.
  Implementation: `lib/logger.ts` multistream POSTs NDJSON to
  `LOG_DESTINATION_URL` when set; verified by tailing the aggregator
  for 5 minutes after cutover.
- [ ] Status page (`status.anti-platform.example`) is configured to
  poll `https://api.anti-platform.example/api/readyz` every 60 s and
  alert on any non-200 response. The status page tooling itself
  (Better Stack / Statuspage.io / etc.) is operator-chosen and not
  configured in-repo; the gate here is "the polling is wired and
  shows green at cutover time".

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
