/**
 * Production migration runner.
 *
 * Applies every pending migration in `lib/db/migrations/` inside Postgres'
 * own transactional DDL (drizzle's migrate() runs each file in a txn). Safe
 * to re-run — already-applied migrations are skipped via `__drizzle_migrations`.
 *
 * Usage: `pnpm --filter @workspace/db run migrate`
 *
 * This is what `scripts/post-merge.sh` calls after every task merge and what
 * production deploys run before booting the API.
 */
import path from "node:path";
import { fileURLToPath } from "node:url";
import { migrate } from "drizzle-orm/node-postgres/migrator";
import { db, pool } from "./index";
import { assertEncryptionConfigured } from "./encryption";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function main() {
  // Validate encryption config up-front. We don't want a deploy to apply the
  // schema, then have the API fail to boot because the key is missing.
  assertEncryptionConfigured();

  const migrationsFolder = path.resolve(__dirname, "..", "migrations");
  const start = Date.now();
  console.log(`[migrate] applying migrations from ${migrationsFolder}`);
  await migrate(db, { migrationsFolder });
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
