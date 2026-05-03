import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { db, pool } from "./index";
import { assertEncryptionConfigured, blindIndex, encrypt } from "./encryption";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Pre-migrate inspection uses `current_schema()` (the first entry in the
// session's search_path) instead of a hard-coded 'public'. This keeps
// production behaviour identical (search_path defaults to public) while
// letting tests run migrations into an ephemeral per-process schema —
// otherwise the backfill would falsely detect legacy tables in public
// while the actual migration runs in the ephemeral schema.
async function tableExists(table: string): Promise<boolean> {
  const r = await db.execute<{ exists: boolean }>(sql`
    SELECT EXISTS(
      SELECT 1 FROM information_schema.tables
       WHERE table_schema = current_schema() AND table_name = ${table}
    ) AS exists
  `);
  return Boolean(r.rows?.[0]?.exists);
}

async function columnExists(table: string, column: string): Promise<boolean> {
  const r = await db.execute<{ exists: boolean }>(sql`
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = current_schema()
         AND table_name = ${table}
         AND column_name = ${column}
    ) AS exists
  `);
  return Boolean(r.rows?.[0]?.exists);
}

/**
 * On legacy DBs (created with `drizzle-kit push` before encryption was
 * introduced), the encrypted columns don't exist yet. Drizzle's migrator wraps
 * every pending migration in a single transaction, so we can't rely on the
 * 0000 baseline adding the encrypted columns and then run the backfill before
 * the destructive 0003 migration commits — a parity-check failure in 0003
 * would roll back 0000-0002 too. Instead, we pre-create the encrypted columns
 * (idempotent) and run the backfill BEFORE invoking drizzle migrate. Drizzle's
 * subsequent `ADD COLUMN IF NOT EXISTS` statements then no-op, and 0003's
 * parity guards see ciphertext present and drop the legacy columns cleanly.
 *
 * On fresh DBs the legacy tables/columns don't exist, so this whole step
 * short-circuits and is a no-op.
 */
async function preMigrateBackfill() {
  if (!(await tableExists("vault_connections"))) return;

  if (await columnExists("vault_connections", "external_account_id")) {
    await db.execute(sql`
      ALTER TABLE "vault_connections"
        ADD COLUMN IF NOT EXISTS "external_account_id_encrypted" text
    `);
    await db.execute(sql`
      ALTER TABLE "vault_connections"
        ADD COLUMN IF NOT EXISTS "external_account_id_hash" text
    `);
    const rows = await db.execute<{ id: string; plaintext: string }>(sql`
      SELECT id::text, external_account_id AS plaintext
        FROM vault_connections
       WHERE external_account_id IS NOT NULL
         AND external_account_id_encrypted IS NULL
    `);
    const pending = rows.rows ?? [];
    if (pending.length > 0) {
      console.log(
        `[migrate] vault encryption pre-backfill: encrypting ${pending.length} legacy row(s)`,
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
    }
  }

  if (!(await tableExists("agent_preferences"))) return;
  const cols: Array<["goals" | "values" | "filters", string]> = [
    ["goals", "goals_encrypted"],
    ["values", "values_encrypted"],
    ["filters", "filters_encrypted"],
  ];
  // Add encrypted columns up-front so we can populate them before drizzle's
  // 0003 destructive pass.
  for (const [, encCol] of cols) {
    await db.execute(sql`
      ALTER TABLE "agent_preferences"
        ADD COLUMN IF NOT EXISTS ${sql.identifier(encCol)} text
    `);
  }
  let total = 0;
  for (const [plainCol, encCol] of cols) {
    if (!(await columnExists("agent_preferences", plainCol))) continue;
    const rows = await db.execute<{ id: string; plain: unknown }>(sql`
      SELECT id::text, ${sql.identifier(plainCol)} AS plain
        FROM agent_preferences
       WHERE ${sql.identifier(encCol)} IS NULL
    `);
    for (const row of rows.rows ?? []) {
      const arr = Array.isArray(row.plain) ? row.plain.map(String) : [];
      const ciphertext = encrypt(JSON.stringify(arr));
      await db.execute(sql`
        UPDATE agent_preferences
           SET ${sql.identifier(encCol)} = ${ciphertext}
         WHERE id = ${row.id}::uuid
      `);
      total++;
    }
  }
  if (total > 0) {
    console.log(
      `[migrate] agent prefs encryption pre-backfill: encrypted ${total} value(s)`,
    );
  }
}

async function main() {
  assertEncryptionConfigured();
  const migrationsFolder = path.resolve(__dirname, "..", "migrations");
  const start = Date.now();
  console.log(`[migrate] applying migrations from ${migrationsFolder}`);

  // Pre-migrate: on legacy DBs, encrypt plaintext data BEFORE the destructive
  // 0003 drops run inside drizzle's single-transaction migration session.
  await preMigrateBackfill();

  // In tests we run migrations into an ephemeral per-process schema
  // (see api-server/tests/setup.ts). Drizzle stores its migration journal
  // in the `drizzle` schema by default — globally — which means the
  // SECOND ephemeral run sees "all migrations already applied" and
  // creates zero tables. Scoping `migrationsSchema` to a per-run schema
  // (passed via TEST_MIGRATIONS_SCHEMA) keeps each ephemeral run fully
  // self-contained without affecting production behaviour (where the
  // env var is unset and drizzle uses its default).
  const migrationsSchema = process.env.TEST_MIGRATIONS_SCHEMA;
  await migrate(
    db,
    migrationsSchema
      ? { migrationsFolder, migrationsSchema }
      : { migrationsFolder },
  );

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
