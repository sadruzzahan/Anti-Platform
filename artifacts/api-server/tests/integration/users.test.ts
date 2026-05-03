import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("users routes", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  // The Clerk-auth fallback in test mode resolves to the OLDEST live
  // user (mirrors the original `getDemoUserId()` semantics). Every test
  // in this file therefore needs at least one live user seeded *before*
  // the request runs, otherwise the route layer returns 401 before
  // reaching the validation/404 paths under test.
  let authUser: Awaited<ReturnType<typeof seedDemoUser>>;
  beforeEach(async () => {
    await resetDb();
    authUser = await seedDemoUser();
  });

  it("GET /api/me returns the seeded demo user", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(200);
    expect(res.body.id).toBe(authUser.id);
    expect(res.body.email).toBe(authUser.email);
  });

  it("GET /api/users lists live users", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
    expect(res.body).toHaveLength(1);
  });

  it("POST /api/users creates a user (201)", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ email: "new@user.test", displayName: "New User" });
    expect(res.status).toBe(201);
    expect(res.body.email).toBe("new@user.test");
  });

  it("POST /api/users returns 400 for invalid body", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ email: "" });
    expect(res.status).toBe(400);
  });

  it("GET /api/users/:id returns 404 for unknown id", async () => {
    const res = await request(app)
      .get("/api/users/00000000-0000-0000-0000-000000000000");
    expect(res.status).toBe(404);
  });

  it("PATCH /api/users/:id updates displayName", async () => {
    const res = await request(app)
      .patch(`/api/users/${authUser.id}`)
      .send({ displayName: "Renamed" });
    expect(res.status).toBe(200);
    expect(res.body.displayName).toBe("Renamed");
  });

  it("DELETE /api/users/:id soft-deletes (204) and removes from list", async () => {
    // Delete a *different* user so the auth-fallback user (oldest live row)
    // remains alive and authenticates the follow-up GET.
    const target = await seedDemoUser({ email: "to-delete@test" });
    const del = await request(app).delete(`/api/users/${target.id}`);
    expect(del.status).toBe(204);
    const list = await request(app).get("/api/users");
    expect(list.body).toHaveLength(1);
    expect(list.body[0].id).toBe(authUser.id);
  });
});
