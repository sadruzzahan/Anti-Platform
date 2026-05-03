# Incident Response

Generic playbook for any production incident. For specific failure
modes see the targeted runbooks (`db-restore.md`, `payouts-incident.md`,
`oauth-outage.md`, `pii-leak.md`).

## Phases

1. **Detect** — page, alert, or customer report.
2. **Triage** — classify severity (`on-call.md`).
3. **Mitigate** — restore service. **This comes before root cause.**
4. **Communicate** — incident channel + status page updates.
5. **Resolve** — confirm green, close incident.
6. **Learn** — write the post-mortem.

## Mitigation playbook (in order of preference)

### A. Roll back the release (preferred if release < 1 h old)

```bash
# 1. Identify the last-known-good release.
curl https://api.anti-platform.example/api/version
# → { "release": "v0.18.3", "sha": "abc1234", ... }

# 2. In Replit deploy UI: Deployments → previous good release → "Promote".
# 3. Confirm cutover.
curl https://api.anti-platform.example/api/version  # SHA should now be the previous good one
pnpm smoke:prod                                      # MUST be green
```

If `pnpm smoke:prod` fails after rollback, page on-call lead — the
issue is likely data-state, not code.

### B. Toggle a feature flag

If the regression is gated behind a flag, flip the flag in the database
(`SELECT * FROM feature_flags`) instead of rolling back. Flag flips are
faster than redeploys and don't affect adjacent features.

### C. Drain & restart

For pure resource exhaustion (memory leak, connection pool exhaustion):

1. Replit deploy → "Restart instances".
2. Confirm `/api/readyz` returns 200 within 60 s on each instance.
3. If not green within 5 min, escalate to rollback.

## Symptom → first action map

### `/api/readyz` returning 503

1. Read the response body: `{ checks: { database: "..." } }` tells you
   which dependency is unhealthy.
2. If `database`: check Postgres connection limits + recent migrations.
   See `db-restore.md` if the DB itself is unreachable.
3. If `connectors.<provider>`: see `oauth-outage.md`.

### `/api/healthz` returning 503

The shutdown gate is open; the process is mid-restart or terminating.
Wait 30 s for the supervisor to bring up a fresh instance. If the gate
stays open, the process is failing to boot — pull the boot log and
look for the env-validator error.

### Sustained 5xx spike

1. Pull a Sentry "issues" view filtered to the last 15 min.
2. If one issue dominates → roll back if release < 1 h old, else hot-fix.
3. If errors spread across many issues → likely an infra dep (DB, OAuth
   provider). Check `/api/readyz`.

## Post-mortem template

Within 5 business days for SEV-1 / late-resolve SEV-2:

```markdown
# Incident: <title> — <date>
- **Severity**: SEV-N
- **Duration**: HH:MM UTC – HH:MM UTC (XX min)
- **Customer impact**: <what / how many>
- **Detection**: <pager / customer / monitoring>
- **Mitigation**: <what restored service>
- **Root cause**: <what actually broke>
- **Five whys**: …
- **Action items**: <owner / due date>
```
