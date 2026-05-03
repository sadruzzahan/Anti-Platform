import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { sql } from "drizzle-orm";
import { db, pool } from "./index";
import { assertEncryptionConfigured, blindIndex, encrypt } from "./encryption";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function columnExists(table: string, column: string): Promise<boolean> {
  const r = await db.execute<{ exists: boolean }>(sql`
    SELECT EXISTS(
      SELECT 1 FROM information_schema.columns
       WHERE table_schema = 'public'
         AND table_name = ${table}
         AND column_name = ${column}
    ) AS exists
  `);
  return Boolean(r.rows?.[0]?.exists);
}

/**
 * Encrypt any legacy plaintext `vault_connections.external_account_id` rows
 * in-place. Runs after schema migrations on every deploy; no-op once the
 * legacy column is dropped.
 */
async function backfillVaultEncryption() {
  if (!(await columnExists("vault_connections", "external_account_id"))) return;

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
    `[migrate] vault encryption backfill: encrypted ${pending.length} row(s)`,
  );
}

/**
 * Encrypt agent_preferences.goals/values/filters from legacy plaintext jsonb
 * into the new ciphertext columns. Idempotent + no-op once plaintext columns
 * are dropped.
 */
async function backfillAgentEncryption() {
  const cols: Array<["goals" | "values" | "filters", string]> = [
    ["goals", "goals_encrypted"],
    ["values", "values_encrypted"],
    ["filters", "filters_encrypted"],
  ];

  // Skip entirely if the new ciphertext columns aren't present yet (shouldn't
  // happen post-migrate, but guards against partial deploys).
  for (const [, encCol] of cols) {
    if (!(await columnExists("agent_preferences", encCol))) {
      console.log(
        `[migrate] agent prefs encryption backfill: ${encCol} column missing, skipping`,
      );
      return;
    }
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
      `[migrate] agent prefs encryption backfill: encrypted ${total} value(s)`,
    );
  } else {
    console.log("[migrate] agent prefs encryption backfill: nothing to do");
  }
}

/**
 * Final cleanup: drop legacy plaintext columns once parity with their
 * encrypted counterparts is verified. Refuses to drop a column if any row
 * still has plaintext but no ciphertext (shouldn't happen post-backfill, but
 * fails loudly if it does so an operator can investigate before data is
 * destroyed). Idempotent.
 */
async function dropLegacyPlaintextColumns() {
  // vault_connections.external_account_id (paired with _encrypted)
  if (await columnExists("vault_connections", "external_account_id")) {
    const stragglers = await db.execute<{ count: string }>(sql`
      SELECT COUNT(*)::text AS count
        FROM vault_connections
       WHERE external_account_id IS NOT NULL
         AND external_account_id_encrypted IS NULL
    `);
    const n = Number(stragglers.rows?.[0]?.count ?? 0);
    if (n > 0) {
      throw new Error(
        `[migrate] refusing to drop vault_connections.external_account_id: ${n} row(s) have plaintext but no ciphertext. Re-run migrate or investigate.`,
      );
    }
    await db.execute(
      sql`ALTER TABLE vault_connections DROP COLUMN IF EXISTS external_account_id`,
    );
    console.log(
      "[migrate] dropped legacy column vault_connections.external_account_id",
    );
  }

  // agent_preferences.{goals,values,filters} (paired with _encrypted)
  for (const [plainCol, encCol] of [
    ["goals", "goals_encrypted"],
    ["values", "values_encrypted"],
    ["filters", "filters_encrypted"],
  ] as const) {
    if (!(await columnExists("agent_preferences", plainCol))) continue;
    const stragglers = await db.execute<{ count: string }>(sql`
      SELECT COUNT(*)::text AS count
        FROM agent_preferences
       WHERE ${sql.identifier(plainCol)} IS NOT NULL
         AND ${sql.identifier(encCol)} IS NULL
    `);
    const n = Number(stragglers.rows?.[0]?.count ?? 0);
    if (n > 0) {
      throw new Error(
        `[migrate] refusing to drop agent_preferences.${plainCol}: ${n} row(s) have plaintext but no ciphertext.`,
      );
    }
    await db.execute(
      sql`ALTER TABLE agent_preferences DROP COLUMN IF EXISTS ${sql.identifier(plainCol)}`,
    );
    console.log(`[migrate] dropped legacy column agent_preferences.${plainCol}`);
  }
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
  await backfillAgentEncryption();
  await dropLegacyPlaintextColumns();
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
