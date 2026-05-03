# Deployment Runbook

How releases get from `main` to production.

## Environments

| Env | Purpose | DB | Domain | Auto-deploy on |
|---|---|---|---|---|
| **dev** | Each contributor's Replit workspace | Per-workspace Postgres | preview iframe | n/a |
| **staging** | Pre-prod validation, e2e + smoke | Isolated Postgres | `staging.anti-platform.example` (apex), `app.staging.anti-platform.example` | every merge to `main` |
| **production** | Live customers | Production Postgres | `anti-platform.example`, `app.anti-platform.example`, `buyer.…`, `admin.…` | manual promote |

## Deploy flow

```
PR → CI green → merge to main
                 │
                 ▼
       auto-deploy to staging
                 │
                 ▼
       pnpm smoke:staging  ← runs in CI against the staging URL
                 │
            green? — no → STAGING_ROLLBACK_WEBHOOK_URL fires → revert
            green? — yes → ready to promote
                 │
                 ▼
   manual: Replit deploy UI → "Promote staging to production"
                 │
                 ▼
       pnpm smoke:prod  ← runs in CI against the prod URL
                 │
            green? — no → automatic rollback to previous release
```

## Promoting to production

1. Open the launch PR (or release ticket) and confirm every box in
   `launch-checklist.md` is checked.
2. Replit deploy UI → staging deployment → "Promote to production".
3. Wait for the cutover. Watch `/api/version` until the SHA flips.
4. CI runs `pnpm smoke:prod`. If it fails, the deploy pipeline auto-
   rolls back to the previous release; on-call is paged.
5. Soak window: monitor Sentry for 30 min. Error rate must be < 1 %.

## Rolling back manually

```bash
# Replit deploy UI: Deployments → previous good release → "Promote".
curl https://api.anti-platform.example/api/version    # confirm SHA
pnpm smoke:prod                                       # confirm green
```

If `smoke:prod` is still red after rollback, the failure is data-state,
not code — switch to `incident-response.md` § Symptom → first action.

## Release metadata

- `artifacts/api-server/build.mjs` writes `dist/release.json` at build
  time with `{ version, sha, builtAt }`.
- The build step also exports `RELEASE_VERSION`, `RELEASE_SHA`,
  `RELEASE_BUILT_AT` so the running process surfaces them via
  `GET /api/version`.
- Sentry is initialised with the same SHA as the release tag, so issues
  group cleanly per release.

## Required CI gates (also see `.github/workflows/ci.yml`)

| Gate | Job | Failure means |
|---|---|---|
| Typecheck | `typecheck` | Reject merge |
| Dead code | `lint:dead` | Reject merge |
| Unit + integration + contract | `test` | Reject merge |
| End-to-end | `e2e` | Reject merge |
| Prod-dep audit | `audit:prod` | Reject merge unless on-call accepts the advisory |
| Coverage ≥ 70 % on `src/lib + routes` | `test` (vitest config) | Reject merge |
| Smoke against staging | `smoke-staging` (post-merge) | Auto-roll-back staging deploy |
| Smoke against prod | `smoke-prod` (post-promote) | Auto-roll-back production deploy |
