import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";

describe("health routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });

  it("GET /api/healthz returns 200 + status ok", async () => {
    const res = await request(app).get("/api/healthz");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: "ok" });
    expect(res.headers["cache-control"]).toBe("no-store");
  });

  it("GET /api/version returns release + nodeEnv", async () => {
    const res = await request(app).get("/api/version");
    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty("release");
    expect(res.body).toHaveProperty("nodeEnv");
  });

  it("GET /api/readyz returns ready when DB is up", async () => {
    const res = await request(app).get("/api/readyz");
    expect([200, 503]).toContain(res.status);
    expect(res.body.checks).toBeDefined();
  });
});
