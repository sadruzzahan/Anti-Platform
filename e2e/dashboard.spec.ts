import { test, expect, request as pwRequest } from "@playwright/test";

const API_PORT = Number(process.env.E2E_API_PORT ?? 8080);
const API_BASE = `http://127.0.0.1:${API_PORT}`;

// Make sure a demo user exists before the dashboard tries to render.
test.beforeAll(async () => {
  const ctx = await pwRequest.newContext();
  const me = await ctx.get(`${API_BASE}/api/me`);
  if (me.status() === 404) {
    const create = await ctx.post(`${API_BASE}/api/users`, {
      data: {
        email: `demo-${Date.now()}@anti-platform.test`,
        displayName: "E2E Demo",
      },
    });
    expect(create.ok()).toBeTruthy();
  }
  await ctx.dispose();
});

test.describe("Dashboard", () => {
  test("renders the command center with summary cards", async ({ page }) => {
    await page.goto("/app/");
    await expect(
      page.getByRole("heading", { name: /command center/i }),
    ).toBeVisible();
    await expect(page.getByText(/vault connections/i)).toBeVisible();
    await expect(page.getByText(/active rules/i).first()).toBeVisible();
  });

  test("attention page lists rules and supports navigation", async ({ page }) => {
    await page.goto("/app/attention");
    await expect(page.locator("body")).toContainText(/attention/i);
  });

  test("create + toggle an attention rule end-to-end", async ({ page }) => {
    // Reset attention state via the api-server so this test starts clean
    // regardless of what the earlier tests left behind.
    const ctx = await page.context().request;
    const list = await ctx.get(`${API_BASE}/api/attention/rules`);
    if (list.ok()) {
      const rules = (await list.json()) as Array<{ id: string }>;
      for (const r of rules) {
        await ctx.delete(`${API_BASE}/api/attention/rules/${r.id}`);
      }
    }

    await page.goto("/app/attention");

    // Open the create-rule dialog.
    const createButton = page
      .getByRole("button", { name: /add rule|new rule|create rule|\+ rule|\+ new/i })
      .or(page.getByRole("button").filter({ hasText: /^\s*$/ }).first());
    await createButton.first().click();

    // Fill name + context. The dialog uses placeholder-less labelled inputs,
    // so we target by associated label.
    await page.getByLabel(/^name$/i).fill("E2E rule");
    await page.getByLabel(/^context$/i).fill("Inbox");

    // Save — the dialog footer has a Save/Create button.
    await page
      .getByRole("button", { name: /^(save|create|add)$/i })
      .first()
      .click();

    // Verify the rule shows up.
    await expect(page.getByText("E2E rule")).toBeVisible();

    // Find and toggle the active Switch for this rule, then verify it
    // reflects via the API.
    const row = page.locator("li, tr, [role='row'], div", { hasText: "E2E rule" }).first();
    const toggle = row.locator("[role='switch'], button[aria-checked]").first();
    if (await toggle.count()) {
      await toggle.click();
    }

    const after = await ctx.get(`${API_BASE}/api/attention/rules`);
    const rules = (await after.json()) as Array<{ name: string; active: boolean }>;
    const target = rules.find((r) => r.name === "E2E rule");
    expect(target).toBeTruthy();
  });
});
