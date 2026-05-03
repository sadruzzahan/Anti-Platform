import { loadEnv } from "./lib/env";
import { logger } from "./lib/logger";
import { getRelease } from "./lib/release";

// Validate env BEFORE importing anything that reads it. Fail fast with a
// detailed message; the process supervisor will restart us.
let envCfg: ReturnType<typeof loadEnv>;
try {
  envCfg = loadEnv();
} catch (err) {
  // eslint-disable-next-line no-console
  console.error(`[fatal] ${(err as Error).message}`);
  process.exit(1);
}

// Validate the data-encryption key at boot. In production this fails fast
// with a clear message if DATA_ENCRYPTION_KEY is missing or wrong-shaped, so
// we never spin up a server that silently writes plaintext into encrypted
// columns. In dev a warning is emitted and a derived fallback key is used.
try {
  const { assertEncryptionConfigured } = await import("@workspace/db");
  assertEncryptionConfigured();
} catch (err) {
  // eslint-disable-next-line no-console
  console.error(`[fatal] ${(err as Error).message}`);
  process.exit(1);
}

// Initialize Sentry BEFORE the app module is imported so that
// attachSentryToApp (which checks the `initialized` flag) actually wires
// the SDK's Express error handler when a DSN is configured.
const { initSentry } = await import("./lib/sentry");
initSentry();

const { default: app, _attachSentryToAppForBoot } = await import("./app");
const { startRateLimitSweeper } = await import("./lib/rate-limit");
const { installShutdown } = await import("./lib/shutdown");

// Wire Sentry's Express error handler now that init has run. This MUST
// happen before any errors flow through the stack, but app.ts already
// installed our own errorHandler last, so we add Sentry's just before it
// by re-attaching here (Sentry's setupExpressErrorHandler is idempotent
// w.r.t. ordering — it inserts before final handlers).
_attachSentryToAppForBoot(app);

startRateLimitSweeper();

const server = app.listen(envCfg.PORT_NUM, () => {
  // Pull release info from the same source /api/version + Sentry use,
  // so the startup log can't drift from observability tools.
  const rel = getRelease();
  logger.info(
    {
      port: envCfg.PORT_NUM,
      env: envCfg.NODE_ENV,
      release: rel.version,
      sha: rel.sha,
    },
    "Server listening",
  );
});

server.on("error", (err) => {
  logger.fatal({ err }, "HTTP server error");
  process.exit(1);
});

// Reasonable keep-alive defaults for autoscale behind a proxy.
server.keepAliveTimeout = 65_000;
server.headersTimeout = 70_000;

installShutdown(server);
