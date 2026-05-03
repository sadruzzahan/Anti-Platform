import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { sql } from "drizzle-orm";
import { db, pool } from "./index";
import { assertEncryptionConfigured, blindIndex, encrypt } from "./encryption";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const MIGRATIONS_TABLE = `"drizzle"."__drizzle_migrations"`;
const SENTINEL_TABLE = "users";

/**
 * If application tables already exist (e.g. a database that was bootstrapped
 * via `drizzle-kit push` before we adopted versioned migrations), but the
 * drizzle migrations journal is empty, stamp the baseline migration as
 * already applied. Without this, the very first call to `migrate()` would
 * try to re-create existing tables and fail.
 *
 * Safe and idempotent: if the journal already records the baseline (or
 * later) migrations, we do nothing.
 */
async function bootstrapBaselineIfNeeded(migrationsFolder: string) {
  await db.execute(sql`CREATE SCHEMA IF NOT EXISTS "drizzle"`);
  await db.execute(sql`
    CREATE TABLE IF NOT EXISTS ${sql.raw(MIGRATIONS_TABLE)} (
      id SERIAL PRIMARY KEY,
      hash text NOT NULL,
      created_at bigint
    )
  `);

  const journalCount = await db.execute<{ c: string }>(
    sql`SELECT count(*)::text AS c FROM ${sql.raw(MIGRATIONS_TABLE)}`,
  );
  const alreadyStamped = Number(journalCount.rows?.[0]?.c ?? 0) > 0;
  if (alreadyStamped) return;

  const sentinelExists = await db.execute<{ exists: boolean }>(sql`
    SELECT EXISTS(
      SELECT 1 FROM information_schema.tables
       WHERE table_schema = 'public' AND table_name = ${SENTINEL_TABLE}
    ) AS exists
  `);
  const hasLegacySchema = Boolean(sentinelExists.rows?.[0]?.exists);
  if (!hasLegacySchema) return;

  const files = readMigrationFiles({ migrationsFolder });
  if (!files.length) return;
  const baseline = files[0];
  console.log(
    `[migrate] detected pre-existing schema with empty migrations journal — stamping baseline ${baseline.hash.slice(0, 12)} as applied`,
  );
  await db.execute(sql`
    INSERT INTO ${sql.raw(MIGRATIONS_TABLE)} (hash, created_at)
    VALUES (${baseline.hash}, ${baseline.folderMillis})
  `);
}

/**
 * One-shot data migration: encrypt any legacy plaintext
 * `vault_connections.external_account_id` rows in-place. Runs after schema
 * migrations on every deploy; no-op once the legacy column is dropped.
 */
async function backfillVaultEncryption() {
  const probe = await db.execute<{ exists: boolean }>(sql`
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = 'vault_connections'
         AND column_name = 'external_account_id'
    ) AS exists
  `);
  if (!probe.rows?.[0]?.exists) return;

  const rows = await db.execute<{ id: string; plaintext: string }>(sql`
    SELECT id::text, external_account_id AS plaintext
      FROM vault_connections
     WHERE external_account_id IS NOT NULL
       AND external_account_id_encrypted IS NULL
  `);
  const pending = rows.rows ?? [];
  if (!pending.length) {
    console.log("[migrate] vault encryption backfill: no legacy rows to migrate");
    return;
  }

  console.log(
    `[migrate] vault encryption backfill: encrypting ${pending.length} legacy row(s)`,
  );
  for (const row of pending) {
    const enc = encrypt(row.plaintext);
    const hash = blindIndex(row.plaintext);
    await db.execute(sql`
      UPDATE vault_connections
         SET external_account_id_encrypted = ${enc},
             external_account_id_hash = ${hash}
       WHERE id = ${row.id}::uuid
    `);
  }
  console.log(
    `[migrate] vault encryption backfill: encrypted ${pending.length} row(s); drop the legacy column once you've verified the next deploy.`,
  );
}

async function main() {
  assertEncryptionConfigured();
  const migrationsFolder = path.resolve(__dirname, "..", "migrations");
  const start = Date.now();
  console.log(`[migrate] applying migrations from ${migrationsFolder}`);
  await bootstrapBaselineIfNeeded(migrationsFolder);
  await migrate(db, { migrationsFolder });
  await backfillVaultEncryption();
  console.log(`[migrate] complete in ${Date.now() - start}ms`);
}

main()
  .catch((err) => {
    console.error("[migrate] failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
