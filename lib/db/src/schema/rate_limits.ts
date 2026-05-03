import {
  pgTable,
  text,
  timestamp,
  integer,
  primaryKey,
  index,
} from "drizzle-orm/pg-core";

/**
 * Postgres-backed fixed-window rate limit counters.
 *
 * One row per (bucket_key, window_start). Window_start is the request time
 * truncated to the rate-limit window size, so concurrent requests inside the
 * same window upsert into the same row and atomically increment `hits`.
 *
 * Old rows are cleaned up by a periodic sweep (anything older than 1h).
 */
export const apiRateLimitsTable = pgTable(
  "api_rate_limits",
  {
    bucketKey: text("bucket_key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    hits: integer("hits").notNull().default(0),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
  },
  (t) => ({
    pk: primaryKey({ columns: [t.bucketKey, t.windowStart] }),
    expiresIdx: index("api_rate_limits_expires_idx").on(t.expiresAt),
  }),
);

export type ApiRateLimit = typeof apiRateLimitsTable.$inferSelect;
export type InsertApiRateLimit = typeof apiRateLimitsTable.$inferInsert;
