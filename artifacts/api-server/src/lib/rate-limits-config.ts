import { rateLimit, userOrIpKey } from "./rate-limit";

/**
 * Default per-principal cap on every mutating request. Generous so honest
 * dashboard usage never hits it; abusive scripts will. Keyed by user id
 * when the caller is identified, falling back to IP otherwise — this is
 * the dual-key strategy required to deter authenticated abuse coming from
 * a shared IP (NAT, corporate egress, botnet).
 */
export const mutationRateLimit = rateLimit({
  name: "mutation",
  limit: 120,
  windowSec: 60,
  keyFn: userOrIpKey("mutation"),
});

/**
 * Tight cap for waitlist signups — common abuse target. Waitlist callers
 * are typically unauthenticated, so the IP path will be used in practice;
 * we still pass the dual-key resolver for consistency in case a future
 * authenticated re-signup flow is added.
 */
export const waitlistRateLimit = rateLimit({
  name: "waitlist",
  limit: 5,
  windowSec: 60,
  keyFn: userOrIpKey("waitlist"),
});

/**
 * Cap on OAuth provider probes — the integrations endpoint hits 3 upstreams
 * per call and we don't want a script to enumerate or DoS those providers.
 * Per-user keying is critical here: a single shared IP must not be able to
 * exhaust the probe budget for every other user behind that IP.
 */
export const integrationsProbeRateLimit = rateLimit({
  name: "integrations-probe",
  limit: 30,
  windowSec: 60,
  keyFn: userOrIpKey("integrations-probe"),
});

/** Cap on inbound auth attempts — placeholder for the future auth task. */
export const authRateLimit = rateLimit({
  name: "auth",
  limit: 10,
  windowSec: 60,
  keyFn: userOrIpKey("auth"),
});
