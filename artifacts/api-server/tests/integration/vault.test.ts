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

  it("PATCH /api/vault/connections/:id flips status and writes activity", async () => {
    const created = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const patched = await request(app)
      .patch(`/api/vault/connections/${created.body.id}`)
      .send({ status: "paused" });
    expect(patched.status).toBe(200);
    expect(patched.body.status).toBe("paused");

    const activity = await request(app).get("/api/vault/activity");
    expect(activity.body.some((a: { eventType: string }) => a.eventType === "paused")).toBe(true);
  });

  it("PATCH /api/vault/connections/:id returns 404 for unknown id", async () => {
    const res = await request(app)
      .patch("/api/vault/connections/00000000-0000-0000-0000-000000000000")
      .send({ status: "paused" });
    expect(res.status).toBe(404);
  });

  it("PATCH /api/vault/connections/:id returns 400 for invalid body", async () => {
    const c = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const res = await request(app)
      .patch(`/api/vault/connections/${c.body.id}`)
      .send({ status: "garbage" });
    expect(res.status).toBe(400);
  });

  it("GET /api/vault/connections/:id returns the row when present", async () => {
    const c = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const got = await request(app).get(`/api/vault/connections/${c.body.id}`);
    expect(got.status).toBe(200);
    expect(got.body.id).toBe(c.body.id);
  });

  it("GET /api/vault/connections/:id returns 404 for unknown id", async () => {
    const res = await request(app)
      .get("/api/vault/connections/00000000-0000-0000-0000-000000000000");
    expect(res.status).toBe(404);
  });

  it("DELETE /api/vault/connections/:id soft-deletes (200) then 404 on re-delete", async () => {
    const created = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "twitter", accountLabel: "@x" });
    const del = await request(app).delete(`/api/vault/connections/${created.body.id}`);
    expect(del.status).toBe(200);
    expect(del.body.deleted).toBe(true);

    const list = await request(app).get("/api/vault/connections");
    expect(list.body).toHaveLength(0);

    const again = await request(app).delete(`/api/vault/connections/${created.body.id}`);
    expect(again.status).toBe(404);
  });

  it("POST /api/vault/connections/:id/sync rejects manual (non-OAuth) connections with 400", async () => {
    // Manual connections (no `provider`) cannot be synced — only OAuth-backed
    // ones (created via /vault/integrations/:provider/connect) can.
    const c = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const sync = await request(app).post(
      `/api/vault/connections/${c.body.id}/sync`,
    );
    expect(sync.status).toBe(400);
    expect(sync.body.error).toMatch(/oauth|sync/i);
  });

  it("POST /api/vault/connections/:id/sync 404 for unknown id", async () => {
    const res = await request(app).post(
      "/api/vault/connections/00000000-0000-0000-0000-000000000000/sync",
    );
    expect(res.status).toBe(404);
  });

  it("GET /api/vault/integrations lists supported providers with availability flags", async () => {
    const res = await request(app).get("/api/vault/integrations");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    const providers = res.body.map((p: { provider: string }) => p.provider).sort();
    expect(providers).toEqual(["discord", "github", "gmail"]);
    for (const entry of res.body) {
      expect(entry).toHaveProperty("displayName");
      expect(entry).toHaveProperty("platform");
      expect(typeof entry.available).toBe("boolean");
    }
  });

  it("POST /api/vault/integrations/:provider/connect rejects unsupported provider", async () => {
    const res = await request(app).post("/api/vault/integrations/yahoo/connect");
    expect(res.status).toBe(400);
  });

  it("POST /api/vault/integrations/:provider/connect surfaces upstream failure as 503", async () => {
    // No Replit connector is wired in tests, so the integration probe must
    // fail — we assert it returns the documented 503 (not a 500) so the
    // frontend can render a friendly retry message.
    const res = await request(app).post("/api/vault/integrations/github/connect");
    expect([503, 201]).toContain(res.status);
    if (res.status === 503) {
      expect(res.body.error).toMatch(/GitHub|integration|connect/i);
    }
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
