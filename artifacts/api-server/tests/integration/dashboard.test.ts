import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("GET /api/dashboard/summary", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  it("returns zeroed aggregates for a fresh user", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(200);
    expect(res.body.vault.connectionsCount).toBe(0);
    expect(res.body.attention.activeRulesCount).toBe(0);
    expect(res.body.marketplace.activeListingsCount).toBe(0);
    expect(res.body.currency).toBe("USD");
  });

  it("returns the documented currency code (USD)", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.body.currency).toBe("USD");
  });

  it("rolls up freshly-created entities", async () => {
    await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    await request(app)
      .post("/api/attention/rules")
      .send({ name: "R", context: "Email", action: "block", priceCents: 0, active: true });
    await request(app)
      .post("/api/marketplace/listings")
      .send({ category: "Browsing", terms: "weekly", priceCents: 100, active: true });

    const res = await request(app).get("/api/dashboard/summary");
    expect(res.body.vault.connectionsCount).toBe(1);
    expect(res.body.attention.activeRulesCount).toBe(1);
    expect(res.body.marketplace.activeListingsCount).toBe(1);
  });

  it("excludes inactive marketplace listings from activeListingsCount", async () => {
    await request(app)
      .post("/api/marketplace/listings")
      .send({ category: "X", terms: "y", priceCents: 100, active: false });
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.body.marketplace.activeListingsCount).toBe(0);
  });
});
