import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("vault routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  it("GET /api/vault/connections returns [] for a fresh user", async () => {
    const res = await request(app).get("/api/vault/connections");
    expect(res.status).toBe(200);
    expect(res.body).toEqual([]);
  });

  it("POST /api/vault/connections creates and lists", async () => {
    const created = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "ada@gmail.com" });
    expect(created.status).toBe(201);
    expect(created.body.platform).toBe("google");

    const list = await request(app).get("/api/vault/connections");
    expect(list.body).toHaveLength(1);
  });

  it("POST /api/vault/connections rejects invalid platform with 400", async () => {
    const res = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "", accountLabel: "x" });
    expect(res.status).toBe(400);
  });

  it("PATCH /api/vault/connections/:id flips status", async () => {
    const created = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const patched = await request(app)
      .patch(`/api/vault/connections/${created.body.id}`)
      .send({ status: "paused" });
    expect(patched.status).toBe(200);
    expect(patched.body.status).toBe("paused");
  });

  it("GET /api/vault/connections/:id returns 404 for unknown id", async () => {
    const res = await request(app)
      .get("/api/vault/connections/00000000-0000-0000-0000-000000000000");
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vault/connections/:id soft-deletes (200)", async () => {
    const created = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "twitter", accountLabel: "@x" });
    const del = await request(app).delete(`/api/vault/connections/${created.body.id}`);
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBe(true);

    const list = await request(app).get("/api/vault/connections");
    expect(list.body).toHaveLength(0);
  });

  it("GET /api/vault/activity respects limit", async () => {
    const res = await request(app).get("/api/vault/activity?limit=5");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it("GET /api/vault/activity returns 400 for non-numeric limit", async () => {
    const res = await request(app).get("/api/vault/activity?limit=abc");
    expect(res.status).toBe(400);
  });
});
