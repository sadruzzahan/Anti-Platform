# Database Restore Runbook

Restore production Postgres from a point-in-time backup. Rehearse this
on staging at least quarterly. **Last rehearsed:** record the date in
the launch PR sign-off.

## Prerequisites

- Replit DB backup access (Owner role on the deployed app).
- A staging deploy that mirrors prod's schema.
- The full git SHA of the release that owns the schema you're restoring
  to (so you can re-apply migrations idempotently).

## Step-by-step

### 1. Stop accepting writes

In Replit deploy UI: scale the api-server to **zero instances**. This
opens the shutdown gate and stops new writes. Existing in-flight requests
have 30 s to complete (matching `installShutdown`'s grace period).

### 2. Snapshot the current state (even if corrupt)

```bash
pg_dump --format=custom --no-owner --no-acl \
  --file=/tmp/pre-restore-$(date -u +%Y%m%dT%H%M%SZ).dump \
  "$DATABASE_URL"
```

Upload the dump to backup storage. **This is mandatory** — once we
restore over the live DB, the corrupt state is gone forever, taking any
forensic evidence with it.

### 3. Restore the chosen point-in-time

In Replit DB UI → "Backups" → choose the timestamp → "Restore". This
creates a fresh database. **Do not point production at it yet.**

### 4. Validate on staging first

Connect the staging api-server to the restored DB:

```bash
DATABASE_URL=<restored-url> pnpm --filter @workspace/api-server run start
pnpm smoke:staging   # MUST be green
```

Spot-check sensitive tables:

```sql
SELECT count(*) FROM users;
SELECT count(*) FROM vault_connections;
SELECT count(*) FROM wallet_transactions WHERE created_at > now() - interval '7 days';
```

### 5. Re-apply migrations (idempotent)

```bash
pnpm --filter @workspace/db run migrate
```

The journal table (`__drizzle_migrations`) makes this safe — already-
applied migrations are skipped.

### 6. Cut production over

Update `DATABASE_URL` in production secrets to the restored URL. Scale
api-server back up. Run smoke:

```bash
pnpm smoke:prod
```

### 7. Communicate

- Status page: "Resolved — restored from backup taken at HH:MM UTC.
  Up to N minutes of writes between then and now were lost."
- Email affected customers if any wrote during the lost window. Use the
  audit log (`audit_events` table) to identify them.

## Common failures

- **Restore taking > 30 min** — escalate to Replit support; the only way
  to speed this up is on the platform side.
- **Migration fails on restored DB** — the backup is older than the
  schema the code expects. Either roll back code to a SHA whose schema
  matches the backup, or roll the schema forward by hand-applying the
  delta (high-risk; pair with on-call lead).
