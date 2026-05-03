import { request as pwRequest, expect } from "@playwright/test";

const API_PORT = Number(process.env.E2E_API_PORT ?? 8080);
const API_BASE = `http://127.0.0.1:${API_PORT}`;

/**
 * Ensures a demo user exists for e2e runs.
 *
 * The Anti-Platform API resolves the active user via `getDemoUserId()`
 * (the oldest seeded user). When none exists:
 *   - `/api/me` returns **503** (HttpError thrown by getDemoUserId), NOT 404.
 *   - Any 503 from `/api/me` → seed a user, then re-verify.
 *   - 200 means a user is already seeded; nothing to do.
 *   - Anything else (network error, 500) → fail loudly.
 *
 * Centralising this here prevents per-spec status-code drift.
 */
export async function ensureDemoUser(label = "E2E Demo"): Promise<void> {
  const ctx = await pwRequest.newContext();
  try {
    const me = await ctx.get(`${API_BASE}/api/me`);
    if (me.status() === 200) return;
    if (me.status() !== 503 && me.status() !== 404) {
      throw new Error(
        `ensureDemoUser: unexpected /api/me status ${me.status()}: ${await me.text()}`,
      );
    }
    const create = await ctx.post(`${API_BASE}/api/users`, {
      data: {
        email: `demo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@anti-platform.test`,
        displayName: label,
      },
    });
    expect(
      create.ok(),
      `ensureDemoUser: POST /api/users failed (${create.status()}): ${await create.text()}`,
    ).toBeTruthy();
    const verify = await ctx.get(`${API_BASE}/api/me`);
    expect(
      verify.status(),
      `ensureDemoUser: /api/me still ${verify.status()} after seeding`,
    ).toBe(200);
  } finally {
    await ctx.dispose();
  }
}
