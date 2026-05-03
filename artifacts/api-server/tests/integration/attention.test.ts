import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("attention routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  async function createRule(overrides: Record<string, unknown> = {}) {
    const res = await request(app)
      .post("/api/attention/rules")
      .send({
        name: "Block ads",
        context: "Inbox",
        action: "block",
        priceCents: 0,
        active: true,
        ...overrides,
      });
    return res;
  }

  it("POST then GET rules", async () => {
    const c = await createRule();
    expect(c.status).toBe(201);
    const list = await request(app).get("/api/attention/rules");
    expect(list.status).toBe(200);
    expect(list.body).toHaveLength(1);
    expect(list.body[0].name).toBe("Block ads");
  });

  it("POST rejects empty name with 400", async () => {
    const res = await createRule({ name: "" });
    expect(res.status).toBe(400);
  });

  it("PATCH toggles active flag", async () => {
    const c = await createRule();
    const p = await request(app)
      .patch(`/api/attention/rules/${c.body.id}`)
      .send({ active: false });
    expect(p.status).toBe(200);
    expect(p.body.active).toBe(false);
  });

  it("DELETE returns 204 then 404", async () => {
    const c = await createRule();
    const d = await request(app).delete(`/api/attention/rules/${c.body.id}`);
    expect(d.status).toBe(204);
    const g = await request(app).get(`/api/attention/rules/${c.body.id}`);
    expect(g.status).toBe(404);
  });

  it("GET /api/attention/earnings returns a 30-day series by default", async () => {
    const res = await request(app).get("/api/attention/earnings");
    expect(res.status).toBe(200);
    expect(res.body.points).toHaveLength(30);
    expect(res.body.currency).toBe("USD");
  });

  it("GET /api/attention/earnings rejects invalid days", async () => {
    const res = await request(app).get("/api/attention/earnings?days=999");
    expect(res.status).toBe(400);
  });

  it("POST /attention/rules/:id/charges credits earnings on a charge rule", async () => {
    const c = await createRule({ action: "charge", priceCents: 250 });
    const charge = await request(app)
      .post(`/api/attention/rules/${c.body.id}/charges`)
      .send({ advertiserName: "Acme Co" });
    expect(charge.status).toBe(201);
    expect(charge.body.amountCents).toBe(250);
    expect(charge.body.source).toBe("attention");
  });

  it("POST /attention/rules/:id/charges rejects on non-charge rule", async () => {
    const c = await createRule({ action: "block" });
    const charge = await request(app)
      .post(`/api/attention/rules/${c.body.id}/charges`)
      .send({ advertiserName: "Acme Co" });
    expect(charge.status).toBe(400);
  });
});
