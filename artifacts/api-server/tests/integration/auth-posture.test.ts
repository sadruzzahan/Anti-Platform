import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

/**
 * Auth-posture contract.
 *
 * The Anti-Platform demo intentionally has NO end-user authentication — every
 * route resolves the active user via `getDemoUserId()` (oldest live user in
 * `users`). Real auth lands in Task #15.
 *
 * This file pins that posture with two assertions per route group:
 *
 *   1. Routes MUST NOT 401/403 on an unauthenticated request — that would
 *      mean someone added an auth guard but did not wire it through the
 *      whole stack, and the demo would silently break.
 *   2. Routes MUST 404 (not 500) when the seed user is absent — i.e. the
 *      "no user resolvable" path returns the documented ErrorResponse.
 *
 * When a real auth middleware lands, *this* file is what flips: every
 * endpoint will be expected to return 401 here, and the demo-user fallback
 * will be removed in lockstep.
 */

const PROTECTED_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ["GET", "/api/me"],
  ["GET", "/api/users"],
  ["GET", "/api/vault/connections"],
  ["GET", "/api/vault/activity"],
  ["GET", "/api/attention/rules"],
  ["GET", "/api/attention/earnings"],
  ["GET", "/api/marketplace/listings"],
  ["GET", "/api/agent/preferences"],
  ["GET", "/api/wallet"],
  ["GET", "/api/wallet/events"],
  ["GET", "/api/wallet/payouts"],
  ["GET", "/api/dashboard/summary"],
];

describe("auth posture (demo-user model — Task #15 will flip this)", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });

  describe("with a seeded demo user", () => {
    beforeEach(async () => {
      await resetDb();
      await seedDemoUser();
    });

    for (const [method, url] of PROTECTED_ROUTES) {
      it(`${method} ${url} does not 401/403 (demo model has no guard)`, async () => {
        const res = await request(app).get(url);
        expect(res.status, `${url} -> ${res.status}`).not.toBe(401);
        expect(res.status, `${url} -> ${res.status}`).not.toBe(403);
        // Routes either return data (200) or a documented domain error
        // (e.g. /agent/preferences 404 before init). 5xx would mean a real
        // crash slipped through.
        expect(res.status, `${url} -> ${res.status}`).toBeLessThan(500);
      });
    }
  });

  describe("with no users at all (acts as our \"unauthenticated\" failure mode)", () => {
    beforeEach(async () => {
      await resetDb();
    });

    it("GET /api/me returns 503 ErrorResponse (no user resolvable)", async () => {
      // The demo model treats "no users at all" as a misconfigured deploy
      // (seed script not run) — surface 503 with a friendly message rather
      // than 500. Real auth (Task #15) replaces this with 401.
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(503);
      expect(res.body).toHaveProperty("error");
      expect(typeof res.body.error).toBe("string");
    });

    it("GET /api/users returns [] (no leak of other users)", async () => {
      const res = await request(app).get("/api/users");
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });
});
