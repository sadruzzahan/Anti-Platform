import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

/**
 * Auth-posture contract for the bearer-token gate.
 *
 * The Anti-Platform demo has no end-user sign-in (Task #15 lands real
 * auth). Until then, the api-server enforces the only auth contract we
 * can pin today via `bearerAuthGate()`:
 *
 *   1. No Authorization header → falls through to the demo user.
 *   2. Authorization header present → MUST be a syntactically valid
 *      `Bearer <token>` with a token of at least 16 chars. Otherwise 401.
 *   3. Health/version/waitlist endpoints are public — never gated.
 *
 * These tests pin all three. When real auth lands, this file is the seam
 * to flip: every "no header" case below becomes a 401 expectation.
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

const PUBLIC_ROUTES: ReadonlyArray<readonly [string, string]> = [
  ["GET", "/api/healthz"],
  ["GET", "/api/version"],
];

describe("auth gate (bearer-token rejection)", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  describe("rejects malformed Authorization headers with 401", () => {
    for (const [, url] of PROTECTED_ROUTES) {
      it(`GET ${url} → 401 on garbage Authorization header`, async () => {
        const res = await request(app)
          .get(url)
          .set("Authorization", "garbage-not-bearer");
        expect(res.status).toBe(401);
        expect(res.body).toHaveProperty("error");
        expect(typeof res.body.error).toBe("string");
      });

      it(`GET ${url} → 401 on too-short bearer token`, async () => {
        const res = await request(app)
          .get(url)
          .set("Authorization", "Bearer abc");
        expect(res.status).toBe(401);
        expect(res.body).toHaveProperty("error");
      });
    }
  });

  describe("accepts the demo posture (no Authorization header)", () => {
    for (const [, url] of PROTECTED_ROUTES) {
      it(`GET ${url} → not 401/403 when unauthenticated (demo fallback)`, async () => {
        const res = await request(app).get(url);
        expect(res.status, `${url} → ${res.status}`).not.toBe(401);
        expect(res.status, `${url} → ${res.status}`).not.toBe(403);
        expect(res.status, `${url} → ${res.status}`).toBeLessThan(500);
      });
    }
  });

  describe("public routes are exempt from the gate", () => {
    for (const [, url] of PUBLIC_ROUTES) {
      it(`GET ${url} → 200 even with garbage Authorization`, async () => {
        const res = await request(app)
          .get(url)
          .set("Authorization", "garbage-not-bearer");
        expect(res.status).toBe(200);
      });
    }

    it("POST /api/waitlist accepts garbage Authorization (public form)", async () => {
      const res = await request(app)
        .post("/api/waitlist")
        .set("Authorization", "Bearer x")
        .send({ email: `pub-${Date.now()}@x.test` });
      expect(res.status).toBe(200);
    });
  });

  describe("with no users at all (acts as our \"empty deploy\" mode)", () => {
    beforeEach(async () => {
      await resetDb();
    });

    it("GET /api/me returns 503 ErrorResponse (no user resolvable)", async () => {
      const res = await request(app).get("/api/me");
      expect(res.status).toBe(503);
      expect(res.body).toHaveProperty("error");
    });

    it("GET /api/users returns [] (no leak of other users)", async () => {
      const res = await request(app).get("/api/users");
      expect(res.status).toBe(200);
      expect(res.body).toEqual([]);
    });
  });
});
