import express, { type Express } from "express";
import pinoHttp from "pino-http";
import { clerkMiddleware } from "@clerk/express";
import { publishableKeyFromHost } from "@clerk/shared/keys";
import router from "./routes";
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
import {
  CLERK_PROXY_PATH,
  clerkProxyMiddleware,
  getClerkProxyHost,
} from "./middlewares/clerkProxyMiddleware";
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

// Clerk Frontend API proxy MUST be mounted before body parsers — it streams
// raw bytes through to Clerk's hosted FAPI. Only active in production.
app.use(CLERK_PROXY_PATH, clerkProxyMiddleware());

// Body parsers with strict size cap (returns 413 on overflow).
const bodyLimit = env().BODY_LIMIT;
app.use(express.json({ limit: bodyLimit }));
app.use(express.urlencoded({ extended: true, limit: bodyLimit }));

// NOTE on rate-limit keying:
// The limiter's `userOrIpKey()` prefers `req.userId` when set and falls back
// to IP. requireAuth (mounted inside the user-scoped routers) populates
// `req.userId` from the verified Clerk session, so authenticated traffic
// gets per-user buckets and unauthenticated traffic stays IP-keyed.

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

app.use(
  clerkMiddleware((req) => ({
    publishableKey: publishableKeyFromHost(
      getClerkProxyHost(req) ?? "",
      process.env.CLERK_PUBLISHABLE_KEY,
    ),
  })),
);

app.use("/api", router);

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
