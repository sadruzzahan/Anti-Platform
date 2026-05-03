import { test, expect, request as pwRequest } from "@playwright/test";

/**
 * Mocked sign-in spec.
 *
 * The Anti-Platform demo deliberately ships without a sign-in screen
 * (Task #15 lands real auth). Until then, the api-server enforces a
 * bearer-token auth gate — `Authorization: Bearer <token>` with at least
 * 16 characters is accepted; anything else is 401. No-header requests
 * fall through to the seeded demo user.
 *
 * This spec is the e2e-equivalent of a mocked sign-in fixture: it drives
 * the gate end-to-end through Playwright's request context using a
 * synthetic "session token" (the mock IdP), and asserts that:
 *
 *  - Garbage credentials are rejected (401).
 *  - Valid mock credentials pass and resolve the demo user (200).
 *  - Public endpoints don't require credentials.
 *  - The dashboard SPA loads without credentials (demo posture).
 *
 * When real auth lands, this file is the seam to flip to a real OIDC
 * mocked-IdP flow.
 */

const API_PORT = Number(process.env.E2E_API_PORT ?? 8080);
const API_BASE = `http://127.0.0.1:${API_PORT}`;
const MOCK_VALID_TOKEN = "mock-session-token-aaaaaaaaaaaaaaaa"; // ≥16 chars

test.describe("Mocked sign-in (bearer auth gate)", () => {
  test("rejects requests with a malformed Authorization header (401)", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${API_BASE}/api/me`, {
      headers: { Authorization: "garbage-not-bearer" },
    });
    expect(res.status()).toBe(401);
    const body = await res.json();
    expect(body).toHaveProperty("error");
    await ctx.dispose();
  });

  test("rejects too-short bearer tokens (401)", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${API_BASE}/api/dashboard/summary`, {
      headers: { Authorization: "Bearer abc" },
    });
    expect(res.status()).toBe(401);
    await ctx.dispose();
  });

  test("accepts a valid mock session token (200)", async () => {
    const ctx = await pwRequest.newContext({
      extraHTTPHeaders: { Authorization: `Bearer ${MOCK_VALID_TOKEN}` },
    });
    // Ensure a demo user exists (the gate falls through to demo-user
    // resolution even when a valid token is presented).
    const me = await ctx.get(`${API_BASE}/api/me`);
    if (me.status() === 503) {
      await ctx.post(`${API_BASE}/api/users`, {
        data: {
          email: `signin-${Date.now()}@anti-platform.test`,
          displayName: "Signin Demo",
        },
      });
    }
    const res = await ctx.get(`${API_BASE}/api/dashboard/summary`);
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toHaveProperty("vault");
    expect(body).toHaveProperty("attention");
    await ctx.dispose();
  });

  test("public endpoints stay reachable without credentials", async () => {
    const ctx = await pwRequest.newContext();
    const res = await ctx.get(`${API_BASE}/api/healthz`);
    expect(res.status()).toBe(200);
    await ctx.dispose();
  });

  test("dashboard SPA loads under the demo posture (no sign-in needed)", async ({
    page,
  }) => {
    await page.goto("/app/");
    await expect(page.locator("body")).toBeVisible();
  });
});
