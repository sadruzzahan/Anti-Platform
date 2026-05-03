// Boot env BEFORE any module that calls loadEnv() runs.
// Tests run with rate-limit disabled (so we can exercise the same route
// repeatedly without crossing the per-IP/user budget) and against the
// live DATABASE_URL — see tests/helpers/db.ts for the per-test reset.

process.env.NODE_ENV = "test";
process.env.PORT = process.env.PORT ?? "5099";
process.env.RATE_LIMIT_DISABLED = "true";
process.env.LOG_LEVEL = "silent";
process.env.WEB_ORIGINS = process.env.WEB_ORIGINS ?? "http://localhost";
// Deterministic 32-byte test key (base64). Real prod uses a real secret.
process.env.DATA_ENCRYPTION_KEY =
  process.env.DATA_ENCRYPTION_KEY ??
  "GXSikwgYQgaa1fuUEhFJOs3IX+w5KfRrmkRBqCh0rj8=";

if (!process.env.DATABASE_URL) {
  throw new Error(
    "DATABASE_URL must be set for tests. Provision a Postgres (e.g. via the Replit DB) and re-run.",
  );
}
