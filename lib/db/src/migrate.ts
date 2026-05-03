import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { db, pool } from "./index";
import { assertEncryptionConfigured, blindIndex, encrypt } from "./encryption";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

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
  // Migrations are written to be idempotent on any starting state (CREATE
  // TABLE IF NOT EXISTS, ADD COLUMN IF NOT EXISTS, CREATE INDEX IF NOT
  // EXISTS, FK guards via DO blocks). Safe on fresh and legacy push-based
  // DBs alike — no baseline-stamping required.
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
