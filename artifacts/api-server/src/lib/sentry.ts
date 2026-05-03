import * as Sentry from "@sentry/node";
import type { Express } from "express";
import { env } from "./env";
import { logger } from "./logger";
import { getRelease } from "./release";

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

  // Sentry's release id is the git SHA so issues correlate exactly with
  // the deployed commit (the launch-checklist's release-correlation
  // contract). /api/version exposes both the human version and the SHA;
  // observability tools key off SHA. release.json (built by build.mjs)
  // is the source of truth, with RELEASE_SHA env as escape-hatch.
  const releaseId = getRelease().sha;
  Sentry.init({
    dsn: e.SENTRY_DSN,
    environment: e.NODE_ENV,
    release: releaseId,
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
  logger.info({ release: releaseId }, "Sentry initialized");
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

export function captureError(
  err: unknown,
  context?: Record<string, unknown> & { userId?: string },
) {
  if (!initialized) return;
  // Pull userId out of context so it is attached to Sentry's `user` field
  // rather than buried in `extra`. Sentry's PII scrubbing in beforeSend
  // already drops auth/cookie headers; user.id is a non-PII opaque uuid in
  // this app, so attaching it is safe and aids debugging.
  const userId = context?.userId;
  const extra = context ? { ...context } : undefined;
  if (extra && "userId" in extra) delete extra.userId;
  Sentry.withScope((scope) => {
    if (userId) scope.setUser({ id: userId });
    if (extra && Object.keys(extra).length > 0) scope.setExtras(extra);
    Sentry.captureException(err);
  });
}

export async function flushSentry(timeoutMs = 2000): Promise<void> {
  if (!initialized) return;
  try {
    await Sentry.flush(timeoutMs);
  } catch {
    /* ignore */
  }
}
