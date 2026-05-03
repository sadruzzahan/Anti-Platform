import { test, expect, request as pwRequest } from "@playwright/test";

/**
 * Post-deploy smoke suite.
 *
 * Tagged `@smoke`; the playwright `smoke` project picks it up and runs it
 * against staging on every merge AND against production on every deploy.
 * If any assertion here fails, the deploy pipeline rolls the release back.
 *
 * The base URL is provided via `SMOKE_BASE_URL` env var (the deploy
 * runner sets it to the freshly-deployed URL). When unset, falls back to
 * the local stack so contributors can `pnpm smoke` for a sanity check.
 *
 * Keep this suite tight — every check is a hard gate on every deploy.
 * Add a check ONLY when its failure means "roll back the release".
 */

const BASE = process.env.SMOKE_BASE_URL ?? "http://127.0.0.1:8080";
const LANDING = process.env.SMOKE_LANDING_URL ?? BASE;
const DASHBOARD = process.env.SMOKE_DASHBOARD_URL ?? BASE;

test.describe("@smoke production-readiness", () => {
  test("api liveness responds 200", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${BASE}/api/healthz`);
    expect(res.status(), `healthz returned ${res.status()}`).toBe(200);
    const body = await res.json();
    expect(body.status).toBe("ok");
    await ctx.dispose();
  });

  test("api readiness reports DB ok", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${BASE}/api/readyz`);
    // 200 = ready; 503 = not ready. Either is "the route works", but
    // smoke MUST reject 503 — that means the new release can't talk to
    // its own database.
    expect(
      res.status(),
      `readyz returned ${res.status()} — DB or critical dep is unreachable`,
    ).toBe(200);
    const body = (await res.json()) as { checks: { database: string } };
    expect(body.checks.database).toBe("ok");
    await ctx.dispose();
  });

  test("api version surfaces release metadata", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${BASE}/api/version`);
    expect(res.status()).toBe(200);
    const body = (await res.json()) as {
      release: string;
      sha: string;
      builtAt: string;
    };
    // "unknown" leaking into prod means build.mjs didn't capture git
    // metadata — that's a release-process bug, fail the deploy.
    expect(body.release, "release version is 'unknown' in deployed build").not.toBe(
      "unknown",
    );
    expect(body.sha, "release sha is 'unknown' in deployed build").not.toBe(
      "unknown",
    );
    expect(body.builtAt).not.toBe("unknown");
    await ctx.dispose();
  });

  test("landing page renders without server error", async ({ page }) => {
    const res = await page.goto(LANDING);
    expect(res?.status() ?? 0).toBeLessThan(500);
    // The landing always shows the brand title.
    await expect(page.locator("body")).toContainText(/anti.?platform/i, {
      timeout: 10_000,
    });
  });

  test("dashboard SPA bootstraps", async ({ page }) => {
    const res = await page.goto(`${DASHBOARD}/app/`);
    expect(res?.status() ?? 0).toBeLessThan(500);
    // Dashboard hydrates client-side; wait for the title-cased nav
    // to appear before declaring the deploy healthy.
    await expect(
      page.getByRole("heading", { name: /command center/i }),
    ).toBeVisible({ timeout: 15_000 });
  });
});
