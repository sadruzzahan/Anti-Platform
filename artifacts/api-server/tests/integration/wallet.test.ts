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

  it("DELETE /api/wallet/payout-method 404 when nothing connected", async () => {
    const res = await request(app).delete("/api/wallet/payout-method");
    expect(res.status).toBe(404);
  });

  it("POST /api/wallet/payout-method rejects empty body with 400", async () => {
    const res = await request(app)
      .post("/api/wallet/payout-method")
      .send({});
    expect(res.status).toBe(400);
  });

  it("POST /api/wallet/payouts rejects non-numeric amount with 400", async () => {
    await request(app)
      .post("/api/wallet/payout-method")
      .send({ type: "stripe", label: "Stripe" });
    const res = await request(app)
      .post("/api/wallet/payouts")
      .send({ amountCents: "lots" });
    expect(res.status).toBe(400);
  });

  it("POST /api/wallet/payouts succeeds once an attention charge funds the balance", async () => {
    await request(app)
      .post("/api/wallet/payout-method")
      .send({ type: "stripe", label: "Stripe Connect" });

    // Generate $5 in earnings via an attention charge.
    const rule = await request(app)
      .post("/api/attention/rules")
      .send({ name: "Sponsored", context: "Inbox", action: "charge", priceCents: 500, active: true });
    const charge = await request(app)
      .post(`/api/attention/rules/${rule.body.id}/charges`)
      .send({ advertiserName: "Acme" });
    expect(charge.status).toBe(201);

    const wallet = await request(app).get("/api/wallet");
    expect(wallet.body.lifetimeEarnedCents).toBeGreaterThanOrEqual(500);

    const payout = await request(app)
      .post("/api/wallet/payouts")
      .send({ amountCents: 500 });
    expect(payout.status).toBe(201);
    expect(payout.body.status).toBe("pending");
    expect(payout.body.amountCents).toBe(500);

    const payouts = await request(app).get("/api/wallet/payouts");
    expect(payouts.body).toHaveLength(1);
  });
});
