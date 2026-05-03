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

pool.on("error", (err) => {
  console.error(
    `[db pool] client error (max=${POOL_MAX} total=${pool.totalCount} idle=${pool.idleCount} waiting=${pool.waitingCount}):`,
    err,
  );
});

// Pool-exhaustion observability: a low-frequency watchdog logs whenever
// callers are queued waiting for a connection. If this fires repeatedly,
// callers are blocking on the pool — bump DATABASE_POOL_MAX, fix a leak,
// or investigate slow upstream queries. Disabled in NODE_ENV=test to keep
// logs clean; tune via DATABASE_EXHAUSTION_WATCH_MS (1ms–60s).
const WATCH_INTERVAL_MS = clampPositiveInt(
  process.env.DATABASE_EXHAUSTION_WATCH_MS,
  2_000,
  60_000,
);
if (process.env.NODE_ENV !== "test") {
  const watcher = setInterval(() => {
    if (pool.waitingCount > 0) {
      console.warn(
        `[db pool] exhaustion: ${pool.waitingCount} caller(s) waiting (max=${POOL_MAX} total=${pool.totalCount} idle=${pool.idleCount}). Increase DATABASE_POOL_MAX or investigate slow queries.`,
      );
    }
  }, WATCH_INTERVAL_MS);
  watcher.unref();
}

// Dev-only row-scoping tripwire: warns when a SELECT/UPDATE/DELETE on a
// user-scoped table is missing a `user_id =` / `user_id IN` predicate.
// Advisory only — see docs/runbooks/database.md for limitations and the
// planned RLS hardening tracked under the GDPR task.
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
    if (!/^\s*(select|update|delete)/.test(lower)) return;
    for (const table of USER_SCOPED_TABLES) {
      const re = new RegExp(`\\b"?${table}"?\\b`, "i");
      if (!re.test(lower)) continue;
      if (/"?user_id"?\s*(=|in\s*\()/.test(lower)) continue;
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
