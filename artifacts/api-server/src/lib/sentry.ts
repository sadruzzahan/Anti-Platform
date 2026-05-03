import * as Sentry from "@sentry/node";
import type { Express } from "express";
import { env } from "./env";
import { logger } from "./logger";

let initialized = false;

/**
 * Initialize Sentry when SENTRY_DSN is present. Safe to call when it isn't —
 * we just log and short-circuit so the rest of the app is unaffected.
 *
 * PII scrubbing:
 * - Authorization, cookie, set-cookie headers are dropped from events.
 * - Request bodies for /waitlist and any /auth path are dropped.
 * - User emails are not attached unless explicitly added by route code.
 */
export function initSentry(): boolean {
  if (initialized) return true;
  const e = env();
  if (!e.SENTRY_DSN) {
    logger.info("Sentry DSN not set — error reporting disabled.");
    return false;
  }

  Sentry.init({
    dsn: e.SENTRY_DSN,
    environment: e.NODE_ENV,
    release: e.RELEASE_VERSION,
    tracesSampleRate: e.IS_PRODUCTION ? 0.1 : 0,
    // We attach our own request id and don't want Sentry's transaction names
    // to leak parameter values.
    sendDefaultPii: false,
    beforeSend(event) {
      // Strip auth/cookie headers from any request snapshot the SDK builds.
      if (event.request?.headers) {
        const h = event.request.headers as Record<string, unknown>;
        delete h["authorization"];
        delete h["cookie"];
        delete h["Authorization"];
        delete h["Cookie"];
        delete h["set-cookie"];
      }
      // Drop request bodies for sensitive paths.
      const url = event.request?.url ?? "";
      if (
        event.request?.data &&
        (url.includes("/waitlist") ||
          url.includes("/auth") ||
          url.includes("/users"))
      ) {
        event.request.data = "[redacted]";
      }
      return event;
    },
  });

  initialized = true;
  logger.info({ release: e.RELEASE_VERSION }, "Sentry initialized");
  return true;
}

/**
 * Wire Sentry's Express error handler. Must be called AFTER routes and
 * BEFORE the application's own error handler so Sentry sees the error first.
 */
export function attachSentryToApp(app: Express) {
  if (!initialized) return;
  Sentry.setupExpressErrorHandler(app);
}

export function captureError(err: unknown, context?: Record<string, unknown>) {
  if (!initialized) return;
  Sentry.captureException(err, context ? { extra: context } : undefined);
}

export async function flushSentry(timeoutMs = 2000): Promise<void> {
  if (!initialized) return;
  try {
    await Sentry.flush(timeoutMs);
  } catch {
    /* ignore */
  }
}
