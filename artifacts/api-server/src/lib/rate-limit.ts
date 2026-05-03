import type { Request, Response, NextFunction } from "express";
import { sql } from "drizzle-orm";
import { db, apiRateLimitsTable } from "@workspace/db";
import { env } from "./env";
import { logger } from "./logger";

export interface RateLimitOptions {
  /** Identifier used as the key prefix, e.g. "waitlist", "mutation". */
  name: string;
  /** Max hits allowed per window. */
  limit: number;
  /** Window length in seconds. */
  windowSec: number;
  /** Resolve the bucket key from the request (defaults to name + IP). */
  keyFn?: (req: Request) => string;
}

const ipOf = (req: Request): string => {
  // Express `req.ip` honors `trust proxy` setting.
  const direct = req.ip;
  if (direct) return direct;
  const xff = req.header("x-forwarded-for");
  if (xff) return xff.split(",")[0].trim();
  return req.socket.remoteAddress ?? "unknown";
};

/**
 * Build a bucket key that prefers the authenticated user id when present
 * and falls back to client IP otherwise. Using user-scoped keys for
 * identified callers prevents shared-IP/NAT/botnet abuse from one
 * principal exhausting another principal's quota — and is required for
 * any meaningful per-user protection on mutating routes.
 *
 * Precedence is deterministic: USER beats IP. When the request has
 * `req.userId` populated by attachCurrentUserMiddleware, we key on it.
 * Otherwise we fall back to the IP-derived key. The resulting bucket
 * scopes are namespaced by `name` so per-route limits don't collide.
 */
export const userOrIpKey =
  (name: string) =>
  (req: Request): string => {
    const uid = (req as Request & { userId?: string }).userId;
    if (uid) return `${name}:user:${uid}`;
    return `${name}:ip:${ipOf(req)}`;
  };

/**
 * Compute the start of the fixed window the given timestamp falls into.
 * Aligning to wall-clock buckets keeps the math simple and lets us cap
 * counter rows per key.
 */
const windowStartOf = (now: Date, windowSec: number): Date => {
  const ms = now.getTime();
  const winMs = windowSec * 1000;
  return new Date(Math.floor(ms / winMs) * winMs);
};

/**
 * Build an Express middleware that applies a Postgres-backed fixed-window
 * rate limit. Failures of the underlying DB are FAIL-OPEN (logged) so a
 * limiter outage cannot take the API down — security middleware should
 * never become a single point of failure.
 */
export function rateLimit(opts: RateLimitOptions) {
  const { name, limit, windowSec } = opts;
  const keyFn = opts.keyFn ?? ((req: Request) => `${name}:ip:${ipOf(req)}`);

  return async (req: Request, res: Response, next: NextFunction) => {
    if (env().RATE_LIMIT_DISABLED) return next();

    const bucketKey = keyFn(req);
    const now = new Date();
    const winStart = windowStartOf(now, windowSec);
    const expiresAt = new Date(winStart.getTime() + windowSec * 1000);

    try {
      // Atomic upsert + increment, returning the resulting count.
      const result = await db
        .insert(apiRateLimitsTable)
        .values({ bucketKey, windowStart: winStart, hits: 1, expiresAt })
        .onConflictDoUpdate({
          target: [apiRateLimitsTable.bucketKey, apiRateLimitsTable.windowStart],
          set: {
            hits: sql`${apiRateLimitsTable.hits} + 1`,
          },
        })
        .returning({ hits: apiRateLimitsTable.hits });

      const hits = result[0]?.hits ?? 1;
      const remaining = Math.max(0, limit - hits);
      const resetSec = Math.max(
        0,
        Math.ceil((expiresAt.getTime() - now.getTime()) / 1000),
      );

      res.setHeader("X-RateLimit-Limit", String(limit));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader("X-RateLimit-Reset", String(resetSec));

      if (hits > limit) {
        res.setHeader("Retry-After", String(resetSec));
        req.log?.warn(
          { bucketKey, hits, limit, windowSec },
          "rate limit exceeded",
        );
        return res
          .status(429)
          .json({ error: "Too many requests. Please try again later." });
      }

      return next();
    } catch (err) {
      // Fail open — limiter must never take down the API.
      logger.error({ err, bucketKey }, "rate limiter DB error (failing open)");
      return next();
    }
  };
}

let sweeperHandle: NodeJS.Timeout | null = null;

/**
 * Periodically remove expired counter rows so the table stays bounded.
 * Runs every 5 minutes; safe to call multiple times (idempotent).
 */
export function startRateLimitSweeper() {
  if (sweeperHandle) return;
  const sweep = async () => {
    try {
      await db.execute(
        sql`DELETE FROM ${apiRateLimitsTable} WHERE ${apiRateLimitsTable.expiresAt} < now() - interval '1 hour'`,
      );
    } catch (err) {
      logger.warn({ err }, "rate limit sweeper failed");
    }
  };
  sweeperHandle = setInterval(sweep, 5 * 60 * 1000);
  // Don't keep the event loop alive for the sweeper alone.
  sweeperHandle.unref?.();
  // Run once at startup.
  void sweep();
}

export function stopRateLimitSweeper() {
  if (sweeperHandle) {
    clearInterval(sweeperHandle);
    sweeperHandle = null;
  }
}
