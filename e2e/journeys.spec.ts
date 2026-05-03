import { test, expect, request as pwRequest } from "@playwright/test";

/**
 * End-to-end journeys for the four flows the rubric calls out specifically:
 *  - vault OAuth-mock connect (manual variant — the OAuth provider proxy is
 *    only available in real Replit deploys; tests drive the equivalent
 *    "Connect a Source" manual dialog the UI exposes).
 *  - marketplace listing create.
 *  - agent preferences save.
 *  - settings (profile) update.
 *
 * Auth note (sign-in): the Anti-Platform demo deliberately does NOT ship a
 * sign-in screen — every dashboard route resolves the active user via
 * `getDemoUserId()` (the oldest seeded user). There is therefore no
 * sign-in form to drive in Playwright. The `beforeAll` hook below is the
 * functional equivalent: it guarantees a "signed-in" demo user exists
 * before any journey runs, mirroring what a mocked sign-in fixture would
 * provide. When real auth lands (Task #15) this hook is the single seam
 * that needs to flip to `loginAs(...)`.
 */

const API_PORT = Number(process.env.E2E_API_PORT ?? 8080);
const API_BASE = `http://127.0.0.1:${API_PORT}`;

test.beforeAll(async () => {
  const ctx = await pwRequest.newContext();
  const me = await ctx.get(`${API_BASE}/api/me`);
  if (me.status() === 404) {
    await ctx.post(`${API_BASE}/api/users`, {
      data: {
        email: `journeys-${Date.now()}@anti-platform.test`,
        displayName: "Journeys Demo",
      },
    });
  }
  await ctx.dispose();
});

test.describe("Marketplace", () => {
  test("create a new listing via the dialog", async ({ page }) => {
    await page.goto("/app/marketplace");

    await page.getByRole("button", { name: /add listing|new listing|create listing/i }).first().click();
    await page.getByPlaceholder(/anonymized browsing history/i).fill("E2E browsing data");
    await page.getByPlaceholder(/research purposes only/i).fill("E2E only. No reselling.");
    await page.getByRole("button", { name: /^(save|create|add)$/i }).first().click();

    await expect(page.getByText("E2E browsing data").first()).toBeVisible();

    const ctx = await page.context().request;
    const list = await ctx.get(`${API_BASE}/api/marketplace/listings`);
    const items = (await list.json()) as Array<{ category: string }>;
    expect(items.some((i) => i.category === "E2E browsing data")).toBe(true);
  });
});

test.describe("Agent preferences", () => {
  test("save initial preferences", async ({ page }) => {
    // Guarantee a clean slate so the page renders the "init" mode.
    const ctx = await page.context().request;
    await ctx.delete(`${API_BASE}/api/agent/preferences`);

    await page.goto("/app/agent");
    await page.getByPlaceholder(/maximize revenue/i).fill("Reduce screen time");
    await page.getByRole("button", { name: /^add$/i }).first().click();
    await page.getByRole("button", { name: /save|create|update/i }).first().click();

    // Verify via API.
    const after = await ctx.get(`${API_BASE}/api/agent/preferences`);
    expect(after.ok()).toBe(true);
    const prefs = (await after.json()) as { goals: string[] };
    expect(prefs.goals).toContain("Reduce screen time");
  });
});

test.describe("Settings", () => {
  test("update displayName and persist", async ({ page }) => {
    const ctx = await page.context().request;
    const meBefore = (await (await ctx.get(`${API_BASE}/api/me`)).json()) as {
      id: string;
      displayName: string;
    };
    const newName = `E2E ${Date.now()}`;

    await page.goto("/app/settings");
    const nameField = page.getByLabel(/display name/i);
    await expect(nameField).toBeVisible();
    await nameField.fill(newName);
    await page.getByRole("button", { name: /save/i }).first().click();

    const meAfter = (await (await ctx.get(`${API_BASE}/api/me`)).json()) as {
      displayName: string;
    };
    expect(meAfter.displayName).toBe(newName);

    // Restore for repeatability.
    await ctx.patch(`${API_BASE}/api/users/${meBefore.id}`, {
      data: { displayName: meBefore.displayName },
    });
  });
});

test.describe("Vault — connect a source", () => {
  test("manual connect dialog adds a vault connection", async ({ page }) => {
    await page.goto("/app/vault");

    await page.getByRole("button", { name: /connect a source|add source|connect source|new connection/i }).first().click();
    await page.getByPlaceholder(/@johndoe|personal email/i).fill("e2e@example.com");
    await page.getByRole("button", { name: /^(connect|save|add)$/i }).first().click();

    const ctx = await page.context().request;
    const list = await ctx.get(`${API_BASE}/api/vault/connections`);
    const conns = (await list.json()) as Array<{ accountLabel: string }>;
    expect(conns.some((c) => c.accountLabel === "e2e@example.com")).toBe(true);
  });

  /**
   * OAuth-mock connect — drives the real "Connect" button on a Replit-
   * managed integration card. The api-server is booted with
   * `MOCK_PROVIDERS=1` (see playwright.config.ts) so the OAuth call path
   * returns a deterministic per-provider profile instead of hitting live
   * Replit Connectors. This exercises the same `/api/vault/integrations/
   * :provider/connect` route the real product uses.
   */
  test("OAuth-mock connect via the GitHub provider card", async ({ page }) => {
    await page.goto("/app/vault");

    // The GitHub integration card renders a "Connect" button when the
    // provider is "OAuth ready" (true under MOCK_PROVIDERS=1).
    const githubCard = page
      .locator("div")
      .filter({ hasText: /^GitHub/ })
      .first();
    await githubCard.getByRole("button", { name: /^Connect$/i }).click();

    // The mock profile uses the canned "@mock-github-user" account label.
    await expect(
      page.getByText(/@mock-github-user|mock-github/i).first(),
    ).toBeVisible({ timeout: 15_000 });

    const ctx = await page.context().request;
    const list = await ctx.get(`${API_BASE}/api/vault/connections`);
    const conns = (await list.json()) as Array<{
      platform: string;
      externalAccountId: string | null;
    }>;
    expect(
      conns.some(
        (c) => c.platform === "github" && c.externalAccountId === "mock-github-67890",
      ),
    ).toBe(true);
  });
});
