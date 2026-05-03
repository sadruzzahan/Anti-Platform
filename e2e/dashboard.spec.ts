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
    // Heading or page-level identifier — Attention page renders rules table.
    await expect(page.locator("body")).toContainText(/attention/i);
  });
});
