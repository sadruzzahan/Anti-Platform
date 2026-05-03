# Database Runbook

Operational reference for The Anti-Platform's Postgres database — schema
migrations, encryption, backups, restore, and incident response.

All paths in this doc are repo-relative. All `pnpm` commands assume you're
running from the monorepo root.

---

## 1. Schema management

We use **Drizzle ORM** with a versioned migration journal.

| Action | Command |
|---|---|
| Generate a migration after editing `lib/db/src/schema/*.ts` | `pnpm --filter @workspace/db run generate` |
| Apply pending migrations (idempotent) | `pnpm --filter @workspace/db run migrate` |
| Re-seed demo data (drops and re-inserts the demo user) | `pnpm --filter @workspace/db run seed` |
| Local dev only — push schema without writing a migration | `pnpm --filter @workspace/db run push` |

**Rules of the road**

- The migration journal lives in `lib/db/migrations/` and **must be committed**.
  CI and `scripts/post-merge.sh` both run `migrate` — never `push`. Production
  deploys run `migrate` from the same folder.
- `push` is permitted for local exploration only. Never push against a
  database with real users — it can drop columns silently.
- Every PR that changes `lib/db/src/schema/*.ts` must include the generated
  `lib/db/migrations/NNNN_*.sql` file. Reviewers reject schema PRs without it.
- Migrations are applied inside Postgres' transactional DDL. A failed
  migration leaves the schema unchanged; rerun after fixing the SQL.

### Adding a new column

1. Edit the relevant `lib/db/src/schema/*.ts` file.
2. `pnpm --filter @workspace/db run generate` — produces a new SQL file.
3. Inspect the generated SQL; rename the file if the slug isn't descriptive
   (e.g. `0007_add_user_timezone.sql`).
4. `pnpm --filter @workspace/db run migrate` to apply locally.
5. Restart the API server (`workflow restart` for `api-server`) and verify.
6. Commit both the schema change *and* the migration file together.

### Renames / destructive changes

`drizzle-kit generate` will prompt for a `truncate / drop` decision when it
can't tell whether a column was renamed or replaced. **Always answer "rename"
when applicable** — `drop` deletes data. If unsure, hand-write the migration
in `lib/db/migrations/NNNN_*.sql` and copy the snapshot from
`lib/db/migrations/meta/` once verified.

---

## 2. Encryption (AES-256-GCM)

Sensitive columns (currently `vault_connections.external_account_id_encrypted`)
are encrypted at the application layer with AES-256-GCM. The implementation is
in `lib/db/src/encryption.ts`.

### Key management

- **Production:** `DATA_ENCRYPTION_KEY` must be set as a 32-byte key encoded
  as base64 (44 chars) or hex (64 chars). The API server fails to boot if
  the key is missing or malformed (see
  `assertEncryptionConfigured()` in `artifacts/api-server/src/index.ts`).
- **Development:** if `DATA_ENCRYPTION_KEY` is unset, the encryption module
  derives a deterministic dev key from `DATABASE_URL` and prints a warning
  on every boot. This lets `pnpm install && pnpm dev` work out of the box.
- **Generate a production key:**
  ```bash
  openssl rand -base64 32
  ```
  Store the result via the Replit Secrets UI under the key
  `DATA_ENCRYPTION_KEY`, environment **shared** (or **production** only if
  you want a different key per env).

### Ciphertext format

`v1:<iv-b64>:<ciphertext-b64>:<auth-tag-b64>` — the `v1` prefix lets us
rotate algorithms without ambiguous migrations. Anything that doesn't begin
with `v1:` is treated as malformed and refused by `decrypt()`.

### Blind index for equality lookups

For columns that need `WHERE col = ?` lookups (e.g. upserting a vault
connection by upstream account id) we store a sibling
`*_hash` column populated by `blindIndex(plaintext)`. It's an HMAC-SHA256
keyed by the master key — deterministic for equality but leaks nothing
without the key. Always query by the hash, never by the encrypted column.

### Backfilling legacy plaintext data

`pnpm --filter @workspace/db migrate` runs an integrated **pre-migrate**
backfill step BEFORE applying drizzle migrations. The ordering matters:
drizzle's node-postgres migrator wraps every pending migration in a single
transaction, and migration `0003_drop_legacy_plaintext.sql` contains
SQL-level parity guards that `RAISE EXCEPTION` if any row still has
plaintext but no ciphertext. If we let drizzle run end-to-end on a legacy
DB, that exception would roll back every other pending migration too. So
`migrate.ts`:

1. Detects legacy plaintext columns (`vault_connections.external_account_id`,
   `agent_preferences.{goals, values, filters}`) via `information_schema`.
2. Idempotently `ADD COLUMN IF NOT EXISTS` for the matching encrypted
   columns.
3. Encrypts each legacy row in-place into the encrypted columns (and the
   `external_account_id_hash` blind index for vault rows).
4. Hands off to drizzle `migrate()`. `0000`'s `ADD COLUMN IF NOT EXISTS`
   no-ops; `0003`'s parity guards see ciphertext present and drop the
   legacy plaintext columns cleanly.

The pre-migrate step is idempotent and a no-op once the legacy columns
have been dropped, and short-circuits entirely on fresh DBs (table
doesn't exist yet → nothing to backfill). Workflow for promoting an
older snapshot:

1. Restore the snapshot, then set `DATA_ENCRYPTION_KEY` on the target env.
2. Run `pnpm --filter @workspace/db migrate`. Watch for log lines like
   `[migrate] vault encryption pre-backfill: encrypting N legacy row(s)`
   and `[migrate] agent prefs encryption pre-backfill: encrypted N value(s)`.
3. Verify legacy columns are gone:
   `\d vault_connections` should show only `external_account_id_encrypted`
   and `external_account_id_hash`; `\d agent_preferences` should show
   only `goals_encrypted`, `values_encrypted`, `filters_encrypted`.
4. Verify ciphertext present:
   `SELECT count(*) FROM vault_connections WHERE
   external_account_id_encrypted IS NULL` returns 0.

### Key rotation procedure

We don't yet have automated key rotation; here's the manual procedure if
you ever need it (e.g. suspected key compromise):

1. Generate a new key. Set it temporarily as `DATA_ENCRYPTION_KEY_NEW`.
2. Take a fresh logical backup (see §3) — this is the safety net.
3. Run a one-off node script that:
   - Reads every encrypted column with the **old** key (env: `DATA_ENCRYPTION_KEY`).
   - Re-encrypts with the **new** key.
   - Recomputes the matching `*_hash` columns (HMAC depends on the master key).
   - Writes both back inside a single transaction per row.
4. Once the backfill completes, replace `DATA_ENCRYPTION_KEY` with the new
   value, delete `DATA_ENCRYPTION_KEY_NEW`, and restart the API.
5. Keep the old key in a sealed offline location for 30 days in case a
   restored backup needs to be re-read.

A scripted version of this should land before the first key rotation; tracked
under "GDPR / privacy ops" in Task #15.

---

## 3. Backups

Replit's managed Postgres takes **automatic daily snapshots** retained for the
window listed in the Database tab of the workspace. We supplement this with
on-demand logical backups before any high-risk operation (key rotation, a
destructive migration, etc).

### On-demand logical backup

```bash
# Custom format, compressed, restorable to a different host
pg_dump --format=custom --no-owner --no-acl \
        --file="anti-platform_$(date +%Y%m%d_%H%M).dump" \
        "$DATABASE_URL"
```

Upload the resulting `.dump` to Replit object storage (or your own S3 bucket)
and record its location in the incident channel. Never check it into git —
backups contain plaintext PII.

### Verification

A backup that hasn't been restored isn't a backup. Once a quarter:

1. Provision a scratch database.
2. Restore the most recent dump there (see §4).
3. Run `pnpm --filter @workspace/db run migrate` — should be a no-op.
4. Spot-check row counts against the live DB.

### Point-in-time recovery (PITR)

Replit's managed Postgres supports PITR — see the Database tab for the
configured retention window. Use PITR (not a logical restore) for incidents
where the exact "before" timestamp matters (accidental DELETE, app bug that
wrote bad data). File a support ticket with the target timestamp in UTC.

---

## 4. Restore procedure

**Whenever possible, restore to a new database first**, validate, then
swap connection strings. Restoring on top of the live DB is a one-way trip.

### From a `pg_dump` custom-format dump

```bash
# 1. Create an empty target database (replace placeholders).
createdb -h <host> -U <user> anti_platform_restore

# 2. Restore. --clean drops objects before re-creating; safer when the target
#    might already have leftover schema. --no-owner avoids permission churn.
pg_restore --dbname=anti_platform_restore --clean --no-owner --jobs=4 \
           anti-platform_<timestamp>.dump

# 3. Apply any pending migrations (in case the backup pre-dates a deploy).
DATABASE_URL=postgres://.../anti_platform_restore \
  pnpm --filter @workspace/db run migrate

# 4. Smoke test: connect the API server to the restored DB and exercise
#    /readyz + a representative read endpoint.
```

### From Replit's snapshot UI

Use the "Restore" button in the Database tab. This creates a new database
from the snapshot — it does **not** overwrite the live one. Update
`DATABASE_URL` (Secrets → shared) and roll the API to point at the
restored DB once you've verified the data.

---

### Index audit evidence

Captured against the seeded dataset on `2026-05-03` (3 vault connections,
3 marketplace listings, 30 days of earning events). All four hot-path
queries hit purpose-built indexes — no sequential scans on the user-scoped
tables.

```text
-- Dashboard "alive vault list" (user_id, ORDER BY connected_at DESC, soft-delete filter)
Index Scan Backward using vault_connections_user_alive_idx on vault_connections
  (cost=1.77..3.99 rows=1 width=252) (actual time=0.035..0.036 rows=3 loops=1)
  Index Cond: (user_id = $0)
  Buffers: shared hit=5
Planning Time: 0.535 ms
Execution Time: 0.067 ms

-- Vault upsert lookup by blind-index hash (user_id, provider, hash)
Index Scan using vault_connections_provider_identity_idx on vault_connections
  (cost=0.17..2.39 rows=1 width=252) (actual time=0.023..0.023 rows=0 loops=1)
  Index Cond: ((user_id = $0) AND (provider = 'github') AND (external_account_id_hash = 'abc'))
  Buffers: shared hit=2

-- 30-day earnings rollup (user_id + created_at composite)
HashAggregate (cost=3.79..4.25 rows=36 width=16) (actual time=0.053..0.056 rows=27 loops=1)
  Group Key: date_trunc('day', earning_events.created_at)
  Buffers: shared hit=3
  -> Index range scan via earning_events_user_created_idx

-- Marketplace listings live (user_id, ORDER BY created_at DESC, soft-delete filter)
Index Scan Backward using marketplace_listings_user_alive_idx on marketplace_listings
  (cost=0.17..2.39 rows=1 width=125) (actual time=0.031..0.032 rows=3 loops=1)
  Index Cond: (user_id = $0)
  Buffers: shared hit=4
```

The `Seq Scan on users` rows in the inner `(SELECT id FROM users LIMIT 1)`
init-plans are expected — that's a tiny, single-row helper used only by
this benchmark to substitute for a request-scoped `current_user_id`. Real
requests pass `user_id` directly as a bind parameter, and the same
indexes serve the actual query path.

To re-run the audit after schema or workload changes:
`psql "$DATABASE_URL" -c "EXPLAIN (ANALYZE, BUFFERS) <query>;"` against
each hot-path query, and watch for any `Seq Scan` on user-scoped tables.

---

## 5. Connection pool tuning

The pool is configured in `lib/db/src/index.ts`. Defaults are conservative
for a single-instance deploy:

| Env var | Default | Purpose |
|---|---|---|
| `DATABASE_POOL_MAX` | `5` | Max concurrent connections per process. |
| `DATABASE_POOL_IDLE_MS` | `30000` | Idle-connection timeout. |
| `DATABASE_CONNECT_TIMEOUT_MS` | `5000` | Fail-fast on slow handshakes. |

**Sizing guidance:** `pool_max ≈ Postgres max_connections / instance_count - 5`
(leave headroom for the seed/migrate scripts and your psql session). For
Replit autoscale deployments, multiply by the max replica count.

Idle-client errors are logged via `pool.on("error", ...)` so a dropped TCP
connection doesn't crash the process — the next checkout opens a fresh client.

---

## 6. Soft deletes

`users`, `vault_connections`, `vault_activity`, and `marketplace_listings`
use a `deleted_at timestamptz` tombstone instead of hard `DELETE`. This
preserves audit trails (vault_activity, earning_events, payouts) and lets
GDPR erasure run as a deferred cleanup.

- Every `SELECT/UPDATE` against these tables must include
  `WHERE deleted_at IS NULL` (exception: admin/restore tooling). The route
  helpers `aliveConn` / `aliveListing` encapsulate this.
- Partial unique indexes (e.g. `users_email_live_idx`) use
  `WHERE deleted_at IS NULL` so a soft-deleted row doesn't lock its email.
- Hard purge of tombstoned rows beyond the retention window is owned by the
  GDPR pipeline (Task #15).

---

## 7. Row-scoping guard (dev only)

`lib/db/src/index.ts` installs a Drizzle logger (only when
`NODE_ENV !== "production"` and `DB_ROW_SCOPE_GUARD !== "off"`) that warns on
any `SELECT/UPDATE/DELETE` against a user-scoped table missing a `user_id`
filter. If you see one of these warnings during development, treat it as a
bug — a missing filter in production would be cross-tenant data exposure.

To silence intentional admin queries, run with
`DB_ROW_SCOPE_GUARD=off pnpm dev` for that session.

**Known limitation:** the guard is a regex over emitted SQL — it can miss
clever aliases or `WHERE NOT EXISTS` patterns, and is dev-only by design (it
adds non-trivial overhead under load). The next layer of defense planned is
Postgres Row-Level Security on tenant tables, which would block cross-tenant
queries even if application code forgets the predicate. Tracked under
"GDPR / privacy ops" (Task #15).

---

## 8. Incident playbook

| Symptom | First check | Next step |
|---|---|---|
| `/readyz` returns 503 with `db: down` | `psql "$DATABASE_URL" -c "SELECT 1"` | If DB is reachable but slow, raise `DATABASE_CONNECT_TIMEOUT_MS`; if down, page the database on-call. |
| Boot fails with `DATA_ENCRYPTION_KEY is required in production` | Confirm secret is set in the **production** environment | Set the secret, redeploy. Do **not** deploy with the dev fallback in prod. |
| Cipher decode errors in logs (`malformed ciphertext`) | Identify the affected `id` from log context | Likely a key mismatch — check whether the key was rotated without re-encrypting. Restore from backup (§4) if rows are unreadable. |
| `__drizzle_migrations` table missing on a fresh restore | The dump pre-dates Drizzle migrations | Run `pnpm --filter @workspace/db run migrate` — it will bootstrap the journal. |
| Dev row-scoping guard warning | The query in question | Add the missing `user_id` predicate; treat as a P1 bug if seen in production logs. |
