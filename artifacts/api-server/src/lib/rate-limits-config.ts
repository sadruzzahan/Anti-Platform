import { rateLimit } from "./rate-limit";
import type { Request } from "express";

const ipOf = (req: Request): string =>
  req.ip ??
  req.header("x-forwarded-for")?.split(",")[0].trim() ??
  req.socket.remoteAddress ??
  "unknown";

/**
 * Default per-IP cap on every mutating request. Generous so honest dashboard
 * usage never hits it; abusive scripts will.
 */
export const mutationRateLimit = rateLimit({
  name: "mutation",
  limit: 120,
  windowSec: 60,
});

/** Tight per-IP cap for waitlist signups — common abuse target. */
export const waitlistRateLimit = rateLimit({
  name: "waitlist",
  limit: 5,
  windowSec: 60,
  keyFn: (req) => `waitlist:ip:${ipOf(req)}`,
});

/**
 * Cap on OAuth provider probes — the integrations endpoint hits 3 upstreams
 * per call and we don't want a script to enumerate or DoS those providers.
 */
export const integrationsProbeRateLimit = rateLimit({
  name: "integrations-probe",
  limit: 30,
  windowSec: 60,
});

/** Cap on inbound auth attempts — placeholder for the future auth task. */
export const authRateLimit = rateLimit({
  name: "auth",
  limit: 10,
  windowSec: 60,
});
