import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb } from "../helpers/db";

describe("POST /api/waitlist", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
  });

  it("accepts a valid email and returns position 1", async () => {
    const res = await request(app)
      .post("/api/waitlist")
      .send({ email: "Alice@Example.COM" });
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.position).toBe(1);
  });

  it("rejects malformed email with 400", async () => {
    const res = await request(app)
      .post("/api/waitlist")
      .send({ email: "not-an-email" });
    expect(res.status).toBe(400);
    expect(res.body.error).toMatch(/email/i);
  });

  it("dedupes by lowercased email — second signup keeps position at 1", async () => {
    const a = await request(app)
      .post("/api/waitlist")
      .send({ email: "dup@example.com" });
    const b = await request(app)
      .post("/api/waitlist")
      .send({ email: "DUP@example.com" });
    expect(a.body.position).toBe(1);
    expect(b.body.position).toBe(1);
  });
});
