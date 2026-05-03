import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { HealthCheckResponse } from "@workspace/api-zod";
import { db } from "@workspace/db";
import { probeAllProviders } from "../lib/integrations";

const router: IRouter = Router();

const READINESS_DB_TIMEOUT_MS = 2000;
const READINESS_PROVIDER_TIMEOUT_MS = 1500;
const READINESS_OVERALL_BUDGET_MS = 3000;

/**
 * Liveness — answers "is the process up". MUST never touch the DB or any
 * external dependency. Used by the platform to decide whether to restart
 * the process.
 */
router.get("/healthz", (_req, res) => {
  const data = HealthCheckResponse.parse({ status: "ok" });
  res.setHeader("Cache-Control", "no-store");
  res.json(data);
});

/**
 * Readiness — answers "is the process ready to serve traffic". Checks:
 *
 *  1. Database connectivity (hard requirement — failure = 503).
 *  2. Replit connector proxy reachability for each supported OAuth
 *     provider (soft signal — failures are reported but do NOT 503,
 *     because individual providers are per-user OAuth grants and a
 *     single missing grant must not gate global traffic).
 *
 * Every check has its own timeout; the whole route is bounded by
 * READINESS_OVERALL_BUDGET_MS so deploy probes never hang.
 */
router.get("/readyz", async (req, res) => {
  res.setHeader("Cache-Control", "no-store");

  const reqId = typeof req.id === "string" ? req.id : undefined;

  const dbCheck = (async () => {
    const out = await db.execute(sql`SELECT 1 AS ok`);
    if (!out.rows[0]) throw new Error("empty result from SELECT 1");
    return "ok";
  })();

  const dbWithTimeout = Promise.race([
    dbCheck,
    new Promise<string>((_, reject) =>
      setTimeout(
        () => reject(new Error("db check timeout")),
        READINESS_DB_TIMEOUT_MS,
      ),
    ),
  ]);

  const providersCheck = probeAllProviders(
    READINESS_PROVIDER_TIMEOUT_MS,
    reqId,
  );

  const overall = Promise.race([
    Promise.allSettled([dbWithTimeout, providersCheck]),
    new Promise<never>((_, reject) =>
      setTimeout(
        () => reject(new Error("readiness overall budget exceeded")),
        READINESS_OVERALL_BUDGET_MS,
      ),
    ),
  ]);

  try {
    const [dbResult, providerResult] = (await overall) as [
      PromiseSettledResult<string>,
      PromiseSettledResult<Awaited<ReturnType<typeof probeAllProviders>>>,
    ];

    if (dbResult.status === "rejected") {
      const message =
        dbResult.reason instanceof Error
          ? dbResult.reason.message
          : String(dbResult.reason);
      return res.status(503).json({
        status: "not_ready",
        checks: { database: message },
      });
    }

    const providers =
      providerResult.status === "fulfilled" ? providerResult.value : [];

    return res.json({
      status: "ready",
      checks: {
        database: "ok",
        connectors: providers.reduce<Record<string, string>>((acc, p) => {
          acc[p.provider] = p.ok ? "ok" : (p.error ?? "unavailable");
          return acc;
        }, {}),
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res
      .status(503)
      .json({ status: "not_ready", checks: { overall: message } });
  }
});

/**
 * Build/version info. Useful for support — "what version is staging on?".
 *
 * Surfaces the release metadata baked into the build: version (semver-ish
 * tag or short sha), git sha, build timestamp, and node env. The build
 * script (`build.mjs`) writes these via env vars at compile time:
 *  - RELEASE_VERSION  ← `git describe --tags --always` or CI tag
 *  - RELEASE_SHA      ← `git rev-parse HEAD`
 *  - RELEASE_BUILT_AT ← ISO-8601 build timestamp
 * Missing values surface as "unknown" rather than empty so support can
 * spot a broken-build deploy at a glance.
 */
router.get("/version", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    release: process.env.RELEASE_VERSION ?? "unknown",
    sha: process.env.RELEASE_SHA ?? "unknown",
    builtAt: process.env.RELEASE_BUILT_AT ?? "unknown",
    nodeEnv: process.env.NODE_ENV ?? "development",
  });
});

export default router;
