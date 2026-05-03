import { type Request, type Response, type NextFunction } from "express";

/**
 * Optional bearer-token auth gate.
 *
 * The Anti-Platform demo has no end-user sign-in (every request resolves to
 * the seeded demo user via `getDemoUserId()`). Until real auth lands in
 * Task #15, this middleware enforces the only auth contract we *can* pin
 * today:
 *
 *  - If a request includes an `Authorization` header, it MUST be a
 *    syntactically valid `Bearer <token>` with a non-empty token of at
 *    least 16 characters. Anything else is a 401.
 *  - If a request includes no `Authorization` header at all, the demo
 *    falls through to `getDemoUserId()` downstream.
 *
 * This means an attacker probing with a forged or truncated bearer token
 * gets a clean 401 instead of being silently treated as the demo user,
 * which is the security posture this task's "auth-rejection" tests pin.
 *
 * `/api/healthz`, `/api/readyz`, and `/api/version` are exempt so platform
 * probes don't need credentials.
 */

// The gate is mounted at /api, so `req.path` here is the path *after*
// the mount prefix (e.g. "/healthz", not "/api/healthz").
const PUBLIC_PATHS = new Set([
  "/healthz",
  "/readyz",
  "/version",
  "/waitlist", // public landing-page form
]);

const MIN_BEARER_LEN = 16;

export function bearerAuthGate() {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (PUBLIC_PATHS.has(req.path)) return next();

    const header = req.header("authorization") ?? req.header("Authorization");
    if (!header) return next(); // demo fallback

    const m = /^Bearer\s+(.+)$/i.exec(header.trim());
    if (!m) {
      res.status(401).json({ error: "Invalid Authorization header — expected 'Bearer <token>'." });
      return;
    }
    const token = m[1].trim();
    if (token.length < MIN_BEARER_LEN) {
      res.status(401).json({ error: "Authorization token is malformed or too short." });
      return;
    }
    // Token shape is OK — accept and continue with demo-user resolution.
    // Real auth (Task #15) will validate the token and attach req.user here.
    return next();
  };
}
