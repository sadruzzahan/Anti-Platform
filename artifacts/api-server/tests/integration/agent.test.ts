import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

describe("agent preferences", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  it("GET returns 404 before init", async () => {
    const res = await request(app).get("/api/agent/preferences");
    expect(res.status).toBe(404);
  });

  it("POST initializes preferences (201) then 409 on second POST", async () => {
    const a = await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["Reduce screen time"], values: ["Privacy"], filters: ["No tracking"] });
    expect(a.status).toBe(201);
    expect(a.body.goals).toEqual(["Reduce screen time"]);

    const b = await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["x"] });
    expect(b.status).toBe(409);
  });

  it("PUT updates and merges existing arrays", async () => {
    await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["A"], values: ["B"], filters: ["C"] });
    const put = await request(app)
      .put("/api/agent/preferences")
      .send({ goals: ["A2"] });
    expect(put.status).toBe(200);
    expect(put.body.goals).toEqual(["A2"]);
    expect(put.body.values).toEqual(["B"]);
    expect(put.body.filters).toEqual(["C"]);
  });

  it("DELETE returns 204 then 404", async () => {
    await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["A"], values: [], filters: [] });
    const d = await request(app).delete("/api/agent/preferences");
    expect(d.status).toBe(204);
    const g = await request(app).delete("/api/agent/preferences");
    expect(g.status).toBe(404);
  });
});
