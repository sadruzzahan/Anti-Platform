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
 * outage of user resolution cannot prevent requests from being served.
 *
 * NOT mounted globally — there is no real authentication in this build,
 * and assigning the same demo user id to every request would collapse
 * every caller into a single shared rate-limit bucket (see the comment
 * in app.ts). When a real auth middleware lands it should populate
 * `req.userId` from the verified session/JWT, and the dual-key behavior
 * in `userOrIpKey` (lib/rate-limit.ts) takes effect automatically.
 *
 * This middleware is kept as a documented helper for routes that ever
 * legitimately need a per-demo-user scope and accept the implication.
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
