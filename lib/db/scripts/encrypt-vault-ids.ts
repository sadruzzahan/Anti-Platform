/**
 * One-shot backfill: encrypt + hash any legacy plaintext
 * `vault_connections.external_account_id` values into the new
 * `external_account_id_encrypted` and `external_account_id_hash` columns.
 *
 * Today's baseline migration ships the new columns from day one, so on a
 * fresh database this script is a no-op. It exists for the future case
 * where a deploy needs to migrate plaintext data captured prior to the
 * encryption rollout (e.g. restoring an older backup). Steps:
 *
 *   1. Add the legacy `external_account_id` column back (manually, via SQL)
 *      if it is missing on the target DB.
 *   2. Set DATA_ENCRYPTION_KEY on the target environment.
 *   3. Run: `pnpm --filter @workspace/db exec tsx scripts/encrypt-vault-ids.ts`
 *   4. Verify counts (printed at end), then drop the legacy column.
 *
 * Idempotent: rows that already have ciphertext are skipped.
 */
import { sql } from "drizzle-orm";
import { db, pool } from "../src/index";
import { blindIndex, encrypt } from "../src/encryption";

interface LegacyRow {
  id: string;
  plaintext: string | null;
}

async function main() {
  // Probe for the legacy column. If it's gone, nothing to do.
  const probe = await db.execute(sql`
    SELECT column_name FROM information_schema.columns
     WHERE table_name = 'vault_connections'
       AND column_name = 'external_account_id'
  `);
  if ((probe.rows as unknown[]).length === 0) {
    console.log(
      "[backfill] legacy external_account_id column not present — nothing to migrate.",
    );
    return;
  }

  const result = await db.execute<LegacyRow>(sql`
    SELECT id, external_account_id AS plaintext
      FROM vault_connections
     WHERE external_account_id IS NOT NULL
       AND external_account_id_encrypted IS NULL
  `);
  const rows = result.rows as LegacyRow[];
  console.log(`[backfill] found ${rows.length} row(s) needing encryption.`);

  let migrated = 0;
  for (const row of rows) {
    if (!row.plaintext) continue;
    const enc = encrypt(row.plaintext);
    const hash = blindIndex(row.plaintext);
    await db.execute(sql`
      UPDATE vault_connections
         SET external_account_id_encrypted = ${enc},
             external_account_id_hash = ${hash}
       WHERE id = ${row.id}::uuid
    `);
    migrated += 1;
  }
  console.log(`[backfill] encrypted ${migrated} row(s).`);
  console.log(
    "[backfill] verify with `SELECT count(*) FROM vault_connections WHERE external_account_id_encrypted IS NULL`, then drop the legacy column.",
  );
}

main()
  .catch((err) => {
    console.error("[backfill] failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
