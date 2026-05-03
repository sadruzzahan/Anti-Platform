import { describe, it, expect, beforeAll, beforeEach } from "vitest";
import request from "supertest";
import path from "node:path";
import fs from "node:fs/promises";
import { fileURLToPath } from "node:url";
import YAML from "yaml";
import OpenAPIResponseValidator from "openapi-response-validator";
import { getTestApp } from "../helpers/app";
import { resetDb, seedDemoUser } from "../helpers/db";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

interface OpenAPISpec {
  paths: Record<string, Record<string, unknown>>;
  components: {
    schemas: Record<string, unknown>;
    responses?: Record<string, unknown>;
  };
}

// `openapi-response-validator` does not resolve `$ref` entries that point
// at `#/components/responses/...`. Walk the response map and inline any
// such references to their target definitions before handing them off.
function resolveResponses(
  responses: Record<string, unknown>,
  components: OpenAPISpec["components"],
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [status, value] of Object.entries(responses)) {
    if (value && typeof value === "object" && "$ref" in value) {
      const ref = (value as { $ref: string }).$ref;
      const m = /^#\/components\/responses\/(.+)$/.exec(ref);
      if (m && components.responses?.[m[1]]) {
        out[status] = components.responses[m[1]];
        continue;
      }
    }
    out[status] = value;
  }
  return out;
}

let spec: OpenAPISpec;

const ResponseValidator =
  (OpenAPIResponseValidator as unknown as { default?: typeof OpenAPIResponseValidator }).default ??
  OpenAPIResponseValidator;

beforeAll(async () => {
  const yamlPath = path.resolve(
    __dirname,
    "../../../../lib/api-spec/openapi.yaml",
  );
  const raw = await fs.readFile(yamlPath, "utf8");
  spec = YAML.parse(raw) as OpenAPISpec;
});

function validatorFor(routePath: string, method: string, status: number) {
  // openapi.yaml uses an `/api` server prefix; spec keys are bare ('/healthz')
  const op = spec.paths[routePath]?.[method.toLowerCase()] as
    | { responses?: Record<string, unknown> }
    | undefined;
  if (!op) throw new Error(`No spec for ${method} ${routePath}`);
  const responses = resolveResponses(
    op.responses as Record<string, unknown>,
    spec.components,
  );
  const v = new ResponseValidator({
    responses: responses as Parameters<typeof ResponseValidator>[0]["responses"],
    components: { schemas: spec.components.schemas as Parameters<typeof ResponseValidator>[0]["components"]["schemas"] },
  });
  return (body: unknown) => v.validateResponse(status, body);
}

// Tiny helper so each case is one expect, not three.
function expectMatchesSpec(
  routePath: string,
  method: string,
  status: number,
  body: unknown,
) {
  const result = validatorFor(routePath, method, status)(body);
  // openapi-response-validator returns `undefined` on success and an
  // `{errors, message}` object on failure. Surface the failure in the diff.
  expect(result).toBeFalsy();
}

describe("OpenAPI contract", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  // ─── health ────────────────────────────────────────────────────────────
  it("GET /healthz", async () => {
    const res = await request(app).get("/api/healthz");
    expect(res.status).toBe(200);
    expectMatchesSpec("/healthz", "get", 200, res.body);
  });

  // ─── waitlist ──────────────────────────────────────────────────────────
  it("POST /waitlist 200", async () => {
    const res = await request(app)
      .post("/api/waitlist")
      .send({ email: "spec@check.test" });
    expect(res.status).toBe(200);
    expectMatchesSpec("/waitlist", "post", 200, res.body);
  });
  it("POST /waitlist 400 ErrorResponse", async () => {
    const res = await request(app).post("/api/waitlist").send({ email: "bad" });
    expect(res.status).toBe(400);
    expectMatchesSpec("/waitlist", "post", 400, res.body);
  });

  // ─── users ─────────────────────────────────────────────────────────────
  it("GET /me", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(200);
    expectMatchesSpec("/me", "get", 200, res.body);
  });
  it("GET /users", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    expectMatchesSpec("/users", "get", 200, res.body);
  });
  it("POST /users 201", async () => {
    const res = await request(app)
      .post("/api/users")
      .send({ email: `u-${Date.now()}@x.test`, displayName: "Spec" });
    expect(res.status).toBe(201);
    expectMatchesSpec("/users", "post", 201, res.body);
  });
  it("POST /users 400", async () => {
    const res = await request(app).post("/api/users").send({ email: "" });
    expect(res.status).toBe(400);
    expectMatchesSpec("/users", "post", 400, res.body);
  });
  it("GET /users/{id} 200", async () => {
    const me = await request(app).get("/api/me");
    const res = await request(app).get(`/api/users/${me.body.id}`);
    expect(res.status).toBe(200);
    expectMatchesSpec("/users/{id}", "get", 200, res.body);
  });
  it("GET /users/{id} 404", async () => {
    const res = await request(app).get(
      "/api/users/00000000-0000-0000-0000-000000000000",
    );
    expect(res.status).toBe(404);
    expectMatchesSpec("/users/{id}", "get", 404, res.body);
  });
  it("PATCH /users/{id} 200", async () => {
    const me = await request(app).get("/api/me");
    const res = await request(app)
      .patch(`/api/users/${me.body.id}`)
      .send({ displayName: "Renamed" });
    expect(res.status).toBe(200);
    expectMatchesSpec("/users/{id}", "patch", 200, res.body);
  });

  // ─── vault ─────────────────────────────────────────────────────────────
  it("GET /vault/connections", async () => {
    const res = await request(app).get("/api/vault/connections");
    expect(res.status).toBe(200);
    expectMatchesSpec("/vault/connections", "get", 200, res.body);
  });
  it("POST /vault/connections 201", async () => {
    const res = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    expect(res.status).toBe(201);
    expectMatchesSpec("/vault/connections", "post", 201, res.body);
  });
  it("POST /vault/connections 400", async () => {
    const res = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "" });
    expect(res.status).toBe(400);
    expectMatchesSpec("/vault/connections", "post", 400, res.body);
  });
  it("GET /vault/connections/{id} 404", async () => {
    const res = await request(app).get(
      "/api/vault/connections/00000000-0000-0000-0000-000000000000",
    );
    expect(res.status).toBe(404);
    expectMatchesSpec("/vault/connections/{id}", "get", 404, res.body);
  });
  it("PATCH + DELETE /vault/connections/{id}", async () => {
    const c = await request(app)
      .post("/api/vault/connections")
      .send({ platform: "google", accountLabel: "x@y.z" });
    const patched = await request(app)
      .patch(`/api/vault/connections/${c.body.id}`)
      .send({ status: "paused" });
    expect(patched.status).toBe(200);
    expectMatchesSpec("/vault/connections/{id}", "patch", 200, patched.body);
    const del = await request(app).delete(`/api/vault/connections/${c.body.id}`);
    expect(del.status).toBe(200);
    expectMatchesSpec("/vault/connections/{id}", "delete", 200, del.body);
  });
  it("GET /vault/integrations", async () => {
    const res = await request(app).get("/api/vault/integrations");
    expect(res.status).toBe(200);
    expectMatchesSpec("/vault/integrations", "get", 200, res.body);
  });
  it("GET /vault/activity", async () => {
    const res = await request(app).get("/api/vault/activity");
    expect(res.status).toBe(200);
    expectMatchesSpec("/vault/activity", "get", 200, res.body);
  });

  // ─── attention ─────────────────────────────────────────────────────────
  it("GET /attention/rules", async () => {
    const res = await request(app).get("/api/attention/rules");
    expect(res.status).toBe(200);
    expectMatchesSpec("/attention/rules", "get", 200, res.body);
  });
  it("POST /attention/rules 201 + PATCH 200", async () => {
    const c = await request(app)
      .post("/api/attention/rules")
      .send({ name: "R", context: "Email", action: "block", priceCents: 0, active: true });
    expect(c.status).toBe(201);
    expectMatchesSpec("/attention/rules", "post", 201, c.body);
    const p = await request(app)
      .patch(`/api/attention/rules/${c.body.id}`)
      .send({ active: false });
    expect(p.status).toBe(200);
    expectMatchesSpec("/attention/rules/{id}", "patch", 200, p.body);
  });
  it("GET /attention/rules/{id} 404", async () => {
    const res = await request(app).get(
      "/api/attention/rules/00000000-0000-0000-0000-000000000000",
    );
    expect(res.status).toBe(404);
    expectMatchesSpec("/attention/rules/{id}", "get", 404, res.body);
  });
  it("GET /attention/earnings", async () => {
    const res = await request(app).get("/api/attention/earnings");
    expect(res.status).toBe(200);
    expectMatchesSpec("/attention/earnings", "get", 200, res.body);
  });
  it("POST /attention/rules/{id}/charges 201", async () => {
    const c = await request(app)
      .post("/api/attention/rules")
      .send({ name: "R", context: "Email", action: "charge", priceCents: 100, active: true });
    const charge = await request(app)
      .post(`/api/attention/rules/${c.body.id}/charges`)
      .send({ advertiserName: "Acme" });
    expect(charge.status).toBe(201);
    expectMatchesSpec("/attention/rules/{id}/charges", "post", 201, charge.body);
  });

  // ─── marketplace ───────────────────────────────────────────────────────
  it("GET /marketplace/listings", async () => {
    const res = await request(app).get("/api/marketplace/listings");
    expect(res.status).toBe(200);
    expectMatchesSpec("/marketplace/listings", "get", 200, res.body);
  });
  it("POST /marketplace/listings 201 + PATCH 200", async () => {
    const c = await request(app)
      .post("/api/marketplace/listings")
      .send({ category: "Browsing", terms: "weekly", priceCents: 100, active: true });
    expect(c.status).toBe(201);
    expectMatchesSpec("/marketplace/listings", "post", 201, c.body);
    const p = await request(app)
      .patch(`/api/marketplace/listings/${c.body.id}`)
      .send({ terms: "daily" });
    expect(p.status).toBe(200);
    expectMatchesSpec("/marketplace/listings/{id}", "patch", 200, p.body);
  });
  it("GET /marketplace/listings/{id} 404", async () => {
    const res = await request(app).get(
      "/api/marketplace/listings/00000000-0000-0000-0000-000000000000",
    );
    expect(res.status).toBe(404);
    expectMatchesSpec("/marketplace/listings/{id}", "get", 404, res.body);
  });
  it("POST /marketplace/listings/{id}/sales 201", async () => {
    const c = await request(app)
      .post("/api/marketplace/listings")
      .send({ category: "Browsing", terms: "weekly", priceCents: 200, active: true });
    const sale = await request(app)
      .post(`/api/marketplace/listings/${c.body.id}/sales`)
      .send({ buyerName: "Acme" });
    expect(sale.status).toBe(201);
    expectMatchesSpec("/marketplace/listings/{id}/sales", "post", 201, sale.body);
  });

  // ─── agent ─────────────────────────────────────────────────────────────
  it("GET /agent/preferences 404", async () => {
    const res = await request(app).get("/api/agent/preferences");
    expect(res.status).toBe(404);
    expectMatchesSpec("/agent/preferences", "get", 404, res.body);
  });
  it("POST /agent/preferences 201", async () => {
    const res = await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["Reduce noise"], values: ["Privacy"], filters: ["No tracking"] });
    expect(res.status).toBe(201);
    expectMatchesSpec("/agent/preferences", "post", 201, res.body);
  });
  it("PUT /agent/preferences 200", async () => {
    await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["A"], values: ["B"], filters: ["C"] });
    const res = await request(app)
      .put("/api/agent/preferences")
      .send({ goals: ["A2"] });
    expect(res.status).toBe(200);
    expectMatchesSpec("/agent/preferences", "put", 200, res.body);
  });

  // ─── wallet ────────────────────────────────────────────────────────────
  it("GET /wallet", async () => {
    const res = await request(app).get("/api/wallet");
    expect(res.status).toBe(200);
    expectMatchesSpec("/wallet", "get", 200, res.body);
  });
  it("GET /wallet/events", async () => {
    const res = await request(app).get("/api/wallet/events");
    expect(res.status).toBe(200);
    expectMatchesSpec("/wallet/events", "get", 200, res.body);
  });
  it("GET /wallet/payouts", async () => {
    const res = await request(app).get("/api/wallet/payouts");
    expect(res.status).toBe(200);
    expectMatchesSpec("/wallet/payouts", "get", 200, res.body);
  });
  it("POST /wallet/payout-method 200", async () => {
    const res = await request(app)
      .post("/api/wallet/payout-method")
      .send({ type: "stripe", label: "Stripe Connect" });
    expect(res.status).toBe(200);
    expectMatchesSpec("/wallet/payout-method", "post", 200, res.body);
  });

  // ─── dashboard ─────────────────────────────────────────────────────────
  it("GET /dashboard/summary", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(200);
    expectMatchesSpec("/dashboard/summary", "get", 200, res.body);
  });
});
