import type { Request, Response, NextFunction } from "express";
import { getDemoUserId } from "../lib/current-user";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      /**
       * The resolved current user id, when available. Populated by
       * attachCurrentUserMiddleware on a best-effort basis — the middleware
       * NEVER throws, so absence of `userId` just means we couldn't identify
       * the caller (e.g. no users seeded yet, or DB hiccup) and downstream
       * code should fall back to IP-only protections.
       */
      userId?: string;
    }
  }
}

/**
 * Resolve the current (demo) user id and attach it to req as `req.userId`.
 *
 * Best-effort: any failure is logged at debug and silently swallowed so an
 * outage of user resolution cannot prevent requests from being served. The
 * downstream rate limiter uses `req.userId` when present and falls back to
 * IP otherwise — see `userOrIpKey` in lib/rate-limit.ts.
 *
 * Mounted globally in app.ts BEFORE the mutation rate limiter so
 * authenticated abuse from shared IPs (NAT, botnets) is keyed per user.
 */
export function attachCurrentUserMiddleware() {
  return async (req: Request, _res: Response, next: NextFunction) => {
    try {
      req.userId = await getDemoUserId();
    } catch (err) {
      req.log?.debug({ err }, "could not resolve current user (best-effort)");
    }
    next();
  };
}
