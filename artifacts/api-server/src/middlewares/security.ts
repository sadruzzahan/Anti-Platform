import helmet from "helmet";
import cors from "cors";
import type { CorsOptions } from "cors";
import type { RequestHandler } from "express";
import { env } from "../lib/env";
import { logger } from "../lib/logger";

/**
 * helmet preset tuned for a JSON API:
 *  - Strict CSP with no inline/script sources at all (this is an API).
 *  - HSTS (1 year, includeSubDomains, preload) — only takes effect over HTTPS.
 *  - Cross-origin policies set so we can serve as an API to the dashboard
 *    on a separate subdomain without leaking via embedding.
 */
export function securityHeadersMiddleware(): RequestHandler {
  return helmet({
    contentSecurityPolicy: {
      useDefaults: false,
      directives: {
        defaultSrc: ["'none'"],
        frameAncestors: ["'none'"],
        baseUri: ["'none'"],
        formAction: ["'none'"],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    crossOriginOpenerPolicy: { policy: "same-origin" },
    referrerPolicy: { policy: "no-referrer" },
    strictTransportSecurity: env().IS_PRODUCTION
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
    // We never serve HTML — frame deny is fine.
    frameguard: { action: "deny" },
    // Disable a few that are HTML-page concepts and add no value for JSON APIs.
    crossOriginEmbedderPolicy: false,
    originAgentCluster: false,
  });
}

/**
 * CORS config driven by WEB_ORIGINS env (comma-separated). In dev we also
 * accept the Replit dev domain and localhost on any port so the workflow
 * preview keeps working without manual config.
 */
export function corsMiddleware(): RequestHandler {
  const e = env();
  const allowList = new Set<string>(e.WEB_ORIGINS_LIST);

  if (!e.IS_PRODUCTION) {
    const dev = process.env["REPLIT_DEV_DOMAIN"];
    if (dev) {
      allowList.add(`https://${dev}`);
      allowList.add(`http://${dev}`);
    }
    // Localhost on any port is OK in dev.
  }

  const opts: CorsOptions = {
    origin(origin, callback) {
      // Same-origin requests / curl / server-to-server have no Origin header.
      if (!origin) return callback(null, true);

      if (allowList.has(origin)) return callback(null, true);

      if (!e.IS_PRODUCTION && /^https?:\/\/localhost(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }
      if (!e.IS_PRODUCTION && /^https?:\/\/127\.0\.0\.1(:\d+)?$/.test(origin)) {
        return callback(null, true);
      }

      logger.warn({ origin }, "CORS rejected origin");
      callback(new Error("Origin not allowed by CORS policy"));
    },
    credentials: true,
    maxAge: 600,
    exposedHeaders: ["x-request-id", "X-RateLimit-Limit", "X-RateLimit-Remaining", "X-RateLimit-Reset", "Retry-After"],
  };

  return cors(opts);
}
