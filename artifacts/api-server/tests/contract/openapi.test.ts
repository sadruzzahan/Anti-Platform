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

describe("OpenAPI contract", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  it("GET /healthz body matches spec", async () => {
    const res = await request(app).get("/api/healthz");
    expect(res.status).toBe(200);
    const validate = validatorFor("/healthz", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("POST /waitlist 200 body matches spec", async () => {
    const res = await request(app)
      .post("/api/waitlist")
      .send({ email: "spec@check.test" });
    expect(res.status).toBe(200);
    const validate = validatorFor("/waitlist", "post", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /me body matches spec", async () => {
    const res = await request(app).get("/api/me");
    expect(res.status).toBe(200);
    const validate = validatorFor("/me", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /users body matches spec", async () => {
    const res = await request(app).get("/api/users");
    expect(res.status).toBe(200);
    const validate = validatorFor("/users", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /vault/connections body matches spec", async () => {
    const res = await request(app).get("/api/vault/connections");
    expect(res.status).toBe(200);
    const validate = validatorFor("/vault/connections", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /vault/activity body matches spec", async () => {
    const res = await request(app).get("/api/vault/activity");
    expect(res.status).toBe(200);
    const validate = validatorFor("/vault/activity", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /attention/rules body matches spec", async () => {
    const res = await request(app).get("/api/attention/rules");
    expect(res.status).toBe(200);
    const validate = validatorFor("/attention/rules", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /attention/earnings body matches spec", async () => {
    const res = await request(app).get("/api/attention/earnings");
    expect(res.status).toBe(200);
    const validate = validatorFor("/attention/earnings", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /marketplace/listings body matches spec", async () => {
    const res = await request(app).get("/api/marketplace/listings");
    expect(res.status).toBe(200);
    const validate = validatorFor("/marketplace/listings", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /dashboard/summary body matches spec", async () => {
    const res = await request(app).get("/api/dashboard/summary");
    expect(res.status).toBe(200);
    const validate = validatorFor("/dashboard/summary", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /wallet body matches spec", async () => {
    const res = await request(app).get("/api/wallet");
    expect(res.status).toBe(200);
    const validate = validatorFor("/wallet", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /wallet/events body matches spec", async () => {
    const res = await request(app).get("/api/wallet/events");
    expect(res.status).toBe(200);
    const validate = validatorFor("/wallet/events", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  it("GET /wallet/payouts body matches spec", async () => {
    const res = await request(app).get("/api/wallet/payouts");
    expect(res.status).toBe(200);
    const validate = validatorFor("/wallet/payouts", "get", 200);
    expect(validate(res.body)).toBeFalsy();
  });

  // ---------------------------------------------------------------------
  // Agent preferences — full CRUD against spec.
  // Without this, the entire /agent router could drift from openapi.yaml
  // unnoticed (architect review flagged this gap).
  // ---------------------------------------------------------------------

  it("GET /agent/preferences 404 body matches ErrorResponse spec", async () => {
    const res = await request(app).get("/api/agent/preferences");
    expect(res.status).toBe(404);
    const validate = validatorFor("/agent/preferences", "get", 404);
    expect(validate(res.body)).toBeFalsy();
  });

  it("POST /agent/preferences 201 body matches AgentPreferences spec", async () => {
    const res = await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["Reduce noise"], values: ["Privacy"], filters: ["No tracking"] });
    expect(res.status).toBe(201);
    const validate = validatorFor("/agent/preferences", "post", 201);
    expect(validate(res.body)).toBeFalsy();
  });

  it("PUT /agent/preferences 200 body matches AgentPreferences spec", async () => {
    await request(app)
      .post("/api/agent/preferences")
      .send({ goals: ["A"], values: ["B"], filters: ["C"] });
    const res = await request(app)
      .put("/api/agent/preferences")
      .send({ goals: ["A2"] });
    expect(res.status).toBe(200);
    const validate = validatorFor("/agent/preferences", "put", 200);
    expect(validate(res.body)).toBeFalsy();
  });
});
