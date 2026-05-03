import { Router, type IRouter } from "express";
import { sql } from "drizzle-orm";
import { HealthCheckResponse } from "@workspace/api-zod";
import { db } from "@workspace/db";

const router: IRouter = Router();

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
 * Readiness — answers "is the process ready to serve traffic". Verifies
 * DB connectivity with a tight timeout. Used by the deploy router to
 * decide whether to send requests to this instance.
 *
 * Connector availability is intentionally NOT probed here: those are
 * per-user OAuth grants, not a global dependency, and probing them would
 * make readiness noisy and slow.
 */
router.get("/readyz", async (_req, res) => {
  res.setHeader("Cache-Control", "no-store");

  const dbCheck = (async () => {
    const out = await db.execute(sql`SELECT 1 AS ok`);
    if (!out.rows[0]) throw new Error("empty result from SELECT 1");
  })();

  try {
    await Promise.race([
      dbCheck,
      new Promise((_, reject) =>
        setTimeout(() => reject(new Error("db check timeout")), 2000),
      ),
    ]);
    return res.json({ status: "ready", checks: { database: "ok" } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res
      .status(503)
      .json({ status: "not_ready", checks: { database: message } });
  }
});

/**
 * Build/version info. Useful for support — "what version is staging on?".
 */
router.get("/version", (_req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    release: process.env.RELEASE_VERSION ?? "unknown",
    nodeEnv: process.env.NODE_ENV ?? "development",
  });
});

export default router;
