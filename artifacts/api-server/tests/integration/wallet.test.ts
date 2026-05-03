import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("wallet routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  it("GET /api/wallet returns zero balance + null payout method initially", async () => {
    const res = await request(app).get("/api/wallet");
    expect(res.status).toBe(200);
    expect(res.body.balanceCents).toBe(0);
    expect(res.body.lifetimeEarnedCents).toBe(0);
    expect(res.body.payoutMethod).toBeNull();
    expect(res.body.currency).toBe("USD");
  });

  it("GET /api/wallet/events and /payouts are empty initially", async () => {
    const events = await request(app).get("/api/wallet/events");
    expect(events.status).toBe(200);
    expect(events.body).toEqual([]);
    const payouts = await request(app).get("/api/wallet/payouts");
    expect(payouts.body).toEqual([]);
  });

  it("POST /api/wallet/payout-method connects, then DELETE returns 204", async () => {
    const c = await request(app)
      .post("/api/wallet/payout-method")
      .send({ type: "stripe", label: "Stripe Connect" });
    expect(c.status).toBe(200);
    expect(c.body.status).toBe("connected");
    const d = await request(app).delete("/api/wallet/payout-method");
    expect(d.status).toBe(204);
  });

  it("POST /api/wallet/payouts rejects when no payout method is connected", async () => {
    const res = await request(app)
      .post("/api/wallet/payouts")
      .send({ amountCents: 100 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/payout method/i);
  });

  it("POST /api/wallet/payouts rejects insufficient balance after onboarding", async () => {
    await request(app)
      .post("/api/wallet/payout-method")
      .send({ type: "stripe", label: "Stripe Connect" });
    const res = await request(app)
      .post("/api/wallet/payouts")
      .send({ amountCents: 10000 });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/insufficient/i);
  });

  it("GET /api/wallet/events rejects invalid query", async () => {
    const res = await request(app).get("/api/wallet/events?limit=999");
    expect(res.status).toBe(400);
  });
});
