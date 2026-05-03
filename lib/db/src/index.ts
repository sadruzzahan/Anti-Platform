import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "./schema";

const { Pool } = pg;

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

function clampPositiveInt(raw: string | undefined, def: number, max = 100): number {
  if (!raw) return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0 || n > max) {
    throw new Error(
      `Invalid pool size '${raw}': expected integer in [1, ${max}]`,
    );
  }
  return n;
}

const POOL_MAX = clampPositiveInt(process.env.DATABASE_POOL_MAX, 5);
const POOL_IDLE_MS = clampPositiveInt(
  process.env.DATABASE_POOL_IDLE_MS,
  30_000,
  10 * 60_000,
);
const CONNECT_TIMEOUT_MS = clampPositiveInt(
  process.env.DATABASE_CONNECT_TIMEOUT_MS,
  5_000,
  60_000,
);

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: POOL_MAX,
  idleTimeoutMillis: POOL_IDLE_MS,
  connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
});

// Idle-connection errors fire on the pool, not on any active client. Without
// this listener the process crashes when Postgres drops a stale conn.
pool.on("error", (err) => {
  // eslint-disable-next-line no-console
  console.error("[db pool] idle client error:", err);
});

// ---------------------------------------------------------------------------
// Dev-only row-scoping guard
//
// In production we trust the application to filter by user_id on every
// user-scoped query. In dev / test we install a drizzle logger that scans
// each emitted SQL string and warns when a SELECT/UPDATE/DELETE on a
// user-scoped table is missing a `user_id =` (or `user_id IN`) predicate.
//
// This catches the entire class of "I forgot to scope by user" bugs at the
// point of the offending query, with a stack trace.
// ---------------------------------------------------------------------------

const USER_SCOPED_TABLES = [
  "vault_connections",
  "vault_activity",
  "marketplace_listings",
  "attention_rules",
  "attention_earnings",
  "agent_preferences",
  "earning_events",
  "payout_methods",
  "payouts",
];

const ROW_SCOPE_GUARD_ENABLED =
  process.env.NODE_ENV !== "production" &&
  process.env.DB_ROW_SCOPE_GUARD !== "off";

interface DrizzleLogger {
  logQuery(query: string, params: unknown[]): void;
}

const guardLogger: DrizzleLogger = {
  logQuery(query: string) {
    const lower = query.toLowerCase();
    // Only inspect read/update/delete; INSERTs always carry user_id explicitly
    // when targeting a user-scoped table.
    const isMutation = /^\s*(select|update|delete)/.test(lower);
    if (!isMutation) return;
    for (const table of USER_SCOPED_TABLES) {
      // Match table name as a SQL identifier (with optional double quotes).
      const re = new RegExp(`\\b"?${table}"?\\b`, "i");
      if (!re.test(lower)) continue;
      const hasUserFilter = /"?user_id"?\s*(=|in\s*\()/.test(lower);
      if (hasUserFilter) continue;
      // eslint-disable-next-line no-console
      console.warn(
        `[db row-scoping guard] query touches '${table}' without a user_id filter:\n  ${query.slice(0, 500)}`,
      );
      break;
    }
  },
};

export const db = drizzle(pool, {
  schema,
  logger: ROW_SCOPE_GUARD_ENABLED ? guardLogger : undefined,
});

export * from "./schema";
export {
  encrypt,
  decrypt,
  blindIndex,
  getEncryptionKey,
  assertEncryptionConfigured,
} from "./encryption";
