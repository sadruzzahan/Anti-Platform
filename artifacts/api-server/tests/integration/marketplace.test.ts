import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("marketplace routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  async function createListing(overrides: Record<string, unknown> = {}) {
    return request(app)
      .post("/api/marketplace/listings")
      .send({
        category: "Browsing history",
        terms: "Anonymized weekly export",
        priceCents: 1500,
        active: true,
        ...overrides,
      });
  }

  it("POST then GET listings", async () => {
    const c = await createListing();
    expect(c.status).toBe(201);
    const list = await request(app).get("/api/marketplace/listings");
    expect(list.body).toHaveLength(1);
    expect(list.body[0].category).toBe("Browsing history");
  });

  it("POST rejects negative price with 400", async () => {
    const c = await createListing({ priceCents: -1 });
    expect(c.status).toBe(400);
  });

  it("PATCH updates terms", async () => {
    const c = await createListing();
    const p = await request(app)
      .patch(`/api/marketplace/listings/${c.body.id}`)
      .send({ terms: "Daily" });
    expect(p.status).toBe(200);
    expect(p.body.terms).toBe("Daily");
  });

  it("DELETE soft-deletes (204) and removes from list", async () => {
    const c = await createListing();
    const d = await request(app).delete(`/api/marketplace/listings/${c.body.id}`);
    expect(d.status).toBe(204);
    const list = await request(app).get("/api/marketplace/listings");
    expect(list.body).toHaveLength(0);
  });

  it("POST /:id/sales credits earnings + bumps counters", async () => {
    const c = await createListing();
    const sale = await request(app)
      .post(`/api/marketplace/listings/${c.body.id}/sales`)
      .send({ buyerName: "Buyer Inc" });
    expect(sale.status).toBe(201);
    expect(sale.body.source).toBe("marketplace");

    const fresh = await request(app).get(`/api/marketplace/listings/${c.body.id}`);
    expect(fresh.body.dataSoldCount).toBe(1);
    expect(fresh.body.revenueCents).toBe(1500);
  });

  it("POST /:id/sales rejects sale on inactive listing", async () => {
    const c = await createListing({ active: false });
    const sale = await request(app)
      .post(`/api/marketplace/listings/${c.body.id}/sales`)
      .send({ buyerName: "X" });
    expect(sale.status).toBe(400);
  });
});
