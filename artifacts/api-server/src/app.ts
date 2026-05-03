import express, { type Express } from "express";
import pinoHttp from "pino-http";
import router from "./routes";
import { bearerAuthGate } from "./middlewares/auth";
import { logger } from "./lib/logger";
import { env } from "./lib/env";
import { errorHandler } from "./middlewares/error";
import {
  securityHeadersMiddleware,
  corsMiddleware,
} from "./middlewares/security";
import { requestIdMiddleware, genReqId } from "./lib/request-id";
import { shutdownGuardMiddleware } from "./lib/shutdown";
import { attachSentryToApp } from "./lib/sentry";
import { mutationRateLimit } from "./lib/rate-limits-config";
// Re-exported below for index.ts to install AFTER initSentry has run.
void attachSentryToApp;

const app: Express = express();

// Trust ONLY the platform's edge proxy hop. Defaulting to `true` would let
// a forged X-Forwarded-For evade per-IP rate limits, since req.ip is what
// the limiter keys on. Replit autoscale fronts us with exactly one proxy
// hop, so trusting `1` is the right default. Operators can override via
// TRUST_PROXY (e.g. "2" if an additional CDN is added).
const trustProxyRaw = env().TRUST_PROXY;
const trustProxyValue: number | string | boolean = trustProxyRaw
  ? /^\d+$/.test(trustProxyRaw)
    ? Number(trustProxyRaw)
    : trustProxyRaw === "true"
      ? true
      : trustProxyRaw === "false"
        ? false
        : trustProxyRaw // pass through CIDR / named preset like "loopback"
  : 1;
app.set("trust proxy", trustProxyValue);

// MUST be first: reject new requests once shutdown begins.
app.use(shutdownGuardMiddleware());

// Stamp every request with x-request-id (generated or trusted from upstream).
app.use(requestIdMiddleware());

app.use(securityHeadersMiddleware());
app.use(corsMiddleware());

app.use(
  pinoHttp({
    logger,
    genReqId,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
    customLogLevel: (_req, res, err) => {
      if (err || res.statusCode >= 500) return "error";
      if (res.statusCode >= 400) return "warn";
      return "info";
    },
  }),
);

// Body parsers with strict size cap (returns 413 on overflow).
const bodyLimit = env().BODY_LIMIT;
app.use(express.json({ limit: bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

// NOTE on rate-limit keying:
// The limiter's `userOrIpKey()` prefers `req.userId` when set and falls back
// to IP. We deliberately do NOT populate `req.userId` from the demo-user
// resolver here — there is no real authenticated principal in this build,
// so attaching the same demo id to every request would collapse every
// caller into a single shared bucket and let one actor throttle everyone
// (especially severe on /waitlist at 5/min). Once a real auth middleware
// lands it should set `req.userId` from the verified session/JWT, and the
// dual-key behavior takes effect automatically without further changes.
// Until then, all unauthenticated traffic is correctly keyed by IP.

// Default rate limit on every mutating method, applied AFTER body parsing
// so we don't burn CPU on rejected requests' bodies (already capped above).
app.use((req, res, next) => {
  const m = req.method;
  if (m === "POST" || m === "PUT" || m === "PATCH" || m === "DELETE") {
    mutationRateLimit(req, res, next);
    return;
  }
  next();
});

app.use("/api", bearerAuthGate(), router);

// Catch-all body-too-large from express.json — surface as a clean 413.
app.use(((err, _req, res, next) => {
  if (
    err &&
    typeof err === "object" &&
    "type" in err &&
    (err as { type?: string }).type === "entity.too.large"
  ) {
    res.status(413).json({ error: "Request body exceeds the size limit." });
    return;
  }
  next(err);
}) as import("express").ErrorRequestHandler);

app.use(errorHandler);

export default app;
export { attachSentryToApp as _attachSentryToAppForBoot };
