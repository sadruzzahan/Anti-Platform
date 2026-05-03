// Boot env BEFORE any module that calls loadEnv() runs.
// Tests run with rate-limit disabled (so we can exercise the same route
// repeatedly without crossing the per-IP/user budget) and against the
// live DATABASE_URL — see tests/helpers/db.ts for the per-test reset.

import { randomBytes } from "node:crypto";
import { execSync } from "node:child_process";
import { Client } from "pg";

process.env.NODE_ENV = "test";
process.env.PORT = process.env.PORT ?? "5099";
process.env.RATE_LIMIT_DISABLED = "true";
process.env.LOG_LEVEL = "silent";
process.env.WEB_ORIGINS = process.env.WEB_ORIGINS ?? "http://localhost";
// Deterministic 32-byte test key (base64). Real prod uses a real secret.
process.env.DATA_ENCRYPTION_KEY =
  process.env.DATA_ENCRYPTION_KEY ??
  "GXSikwgYQgaa1fuUEhFJOs3IX+w5KfRrmkRBqCh0rj8=";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set for tests. Provision a Postgres (e.g. via the Replit DB) and re-run.",
  );
}

/**
 * Ephemeral schema isolation.
 *
 * Each vitest process gets its own Postgres schema (e.g. `vitest_a1b2c3`),
 * created fresh and used as the search_path via the libpq `options`
 * connection parameter. Migrations run *into that schema* — the public
 * schema is never touched. After the suite, the schema is dropped.
 *
 * This makes `pnpm test` self-contained: a developer just needs a
 * reachable Postgres (any one) and the suite provisions everything else
 * itself, including across parallel CI jobs.
 *
 * Opt-out: set `KEEP_TEST_SCHEMA=1` to skip the drop (useful when
 * debugging a failing test against the live data).
 */
const baseUrl = process.env.DATABASE_URL;
const schemaName = `vitest_${randomBytes(4).toString("hex")}`;

async function provisionEphemeralSchema(): Promise<void> {
  const admin = new Client({ connectionString: baseUrl });
  await admin.connect();
  try {
    await admin.query(`CREATE SCHEMA IF NOT EXISTS "${schemaName}"`);
  } finally {
    await admin.end();
  }

  // Rewrite DATABASE_URL so every connection (drizzle pool, migrate
  // script) lands in the ephemeral schema via libpq's `options=-c…`
  // parameter.
  //
  // We build the query string manually instead of via URLSearchParams
  // because the latter encodes spaces as `+`, and pg-connection-string
  // does NOT decode `+` back into a space. libpq then sees the literal
  // `+` and rejects the option string. Hand-encoding with `%20`
  // round-trips through pg-connection-string cleanly.
  const optsValue = encodeURIComponent(`-c search_path=${schemaName}`);
  const sep = baseUrl.includes("?") ? "&" : "?";
  process.env.DATABASE_URL = `${baseUrl}${sep}options=${optsValue}`;

  // Run migrations into the ephemeral schema. We invoke the existing
  // migrate entry point so the test path uses the same exact code path
  // production does. TEST_MIGRATIONS_SCHEMA pins drizzle's migration
  // journal table inside the ephemeral schema (otherwise drizzle's
  // default `drizzle.__drizzle_migrations` is global and the second
  // ephemeral run sees "already applied" and creates zero tables).
  execSync("pnpm --filter @workspace/db run migrate", {
    stdio: "inherit",
    env: {
      ...process.env,
      DATABASE_URL: process.env.DATABASE_URL,
      TEST_MIGRATIONS_SCHEMA: schemaName,
    },
  });
}

async function dropEphemeralSchema(): Promise<void> {
  if (process.env.KEEP_TEST_SCHEMA === "1") return;
  // Use the original (un-rewritten) URL so the DROP isn't constrained by
  // the search_path we just set.
  const admin = new Client({ connectionString: baseUrl });
  try {
    await admin.connect();
    await admin.query(`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE`);
  } catch {
    /* best effort */
  } finally {
    await admin.end().catch(() => {});
  }
}

await provisionEphemeralSchema();

// Self-test: prove the rewritten DATABASE_URL actually pins search_path
// to our ephemeral schema. If this fails, the test pool would fall back
// to public and any "table does not exist" errors during tests would be
// a search_path bug rather than a real schema regression.
{
  const probe = new Client({ connectionString: process.env.DATABASE_URL });
  await probe.connect();
  try {
    const r = await probe.query<{ search_path: string }>("SHOW search_path");
    if (!r.rows[0]?.search_path?.includes(schemaName)) {
      throw new Error(
        `search_path probe failed: expected '${schemaName}', got '${r.rows[0]?.search_path}'. DATABASE_URL=${process.env.DATABASE_URL}`,
      );
    }
  } finally {
    await probe.end();
  }
}

// Vitest globalTeardown isn't wired (we don't want a separate file just
// for this), so register a process exit hook instead.
process.on("beforeExit", () => {
  void dropEphemeralSchema();
});
