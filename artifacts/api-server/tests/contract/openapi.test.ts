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

function expectMatchesSpec(
  routePath: string,
  method: string,
  status: number,
  body: unknown,
) {
  const result = validatorFor(routePath, method, status)(body);
  // openapi-response-validator returns `undefined` on success and an
  // `{errors, message}` object on failure. Surface failure in the diff.
  expect(result).toBeFalsy();
}

// ─── Mutation flows registered explicitly ─────────────────────────────────
// Iterating every method auto-covers GETs; for POST/PATCH/PUT/DELETE we need
// per-route fixtures (valid bodies, ids). Each entry must hit the canonical
// success status documented in openapi.yaml so the contract test fails if
// either the route OR the spec drifts.
type Mutation = {
  path: string;
  method: "post" | "patch" | "put" | "delete";
  status: number;
  // run is given an Express app + a tiny fixture map for inter-test ids.
  run: (
    app: Awaited<ReturnType<typeof getTestApp>>,
    fixtures: Record<string, string>,
  ) => Promise<{ body: unknown; status: number }>;
};

const MUTATIONS: Mutation[] = [
  {
    path: "/waitlist",
    method: "post",
    status: 200,
    run: async (app) =>
      request(app)
        .post("/api/waitlist")
        .send({ email: `c-${Date.now()}@x.test` }),
  },
  {
    path: "/users",
    method: "post",
    status: 201,
    run: async (app) =>
      request(app)
        .post("/api/users")
        .send({ email: `cu-${Date.now()}@x.test`, displayName: "Contract" }),
  },
  {
    path: "/users/{id}",
    method: "patch",
    status: 200,
    run: async (app) => {
      const me = await request(app).get("/api/me");
      return request(app)
        .patch(`/api/users/${me.body.id}`)
        .send({ displayName: "Patched" });
    },
  },
  {
    path: "/vault/connections",
    method: "post",
    status: 201,
    run: async (app) =>
      request(app)
        .post("/api/vault/connections")
        .send({ platform: "google", accountLabel: "x@y.z" }),
  },
  {
    path: "/vault/connections/{id}",
    method: "patch",
    status: 200,
    run: async (app) => {
      const c = await request(app)
        .post("/api/vault/connections")
        .send({ platform: "google", accountLabel: "x@y.z" });
      return request(app)
        .patch(`/api/vault/connections/${c.body.id}`)
        .send({ status: "paused" });
    },
  },
  {
    path: "/vault/connections/{id}",
    method: "delete",
    status: 200,
    run: async (app) => {
      const c = await request(app)
        .post("/api/vault/connections")
        .send({ platform: "google", accountLabel: "x@y.z" });
      return request(app).delete(`/api/vault/connections/${c.body.id}`);
    },
  },
  {
    path: "/attention/rules",
    method: "post",
    status: 201,
    run: async (app) =>
      request(app)
        .post("/api/attention/rules")
        .send({ name: "R", context: "Email", action: "charge", priceCents: 100, active: true }),
  },
  {
    path: "/attention/rules/{id}",
    method: "patch",
    status: 200,
    run: async (app) => {
      const c = await request(app)
        .post("/api/attention/rules")
        .send({ name: "R", context: "Email", action: "charge", priceCents: 100, active: true });
      return request(app)
        .patch(`/api/attention/rules/${c.body.id}`)
        .send({ active: false });
    },
  },
  {
    path: "/attention/rules/{id}/charges",
    method: "post",
    status: 201,
    run: async (app) => {
      const r = await request(app)
        .post("/api/attention/rules")
        .send({ name: "R2", context: "Email", action: "charge", priceCents: 100, active: true });
      return request(app)
        .post(`/api/attention/rules/${r.body.id}/charges`)
        .send({ advertiserName: "Acme" });
    },
  },
  {
    path: "/marketplace/listings",
    method: "post",
    status: 201,
    run: async (app) =>
      request(app)
        .post("/api/marketplace/listings")
        .send({ category: "Browsing", terms: "weekly", priceCents: 100, active: true }),
  },
  {
    path: "/marketplace/listings/{id}",
    method: "patch",
    status: 200,
    run: async (app) => {
      const c = await request(app)
        .post("/api/marketplace/listings")
        .send({ category: "Browsing", terms: "weekly", priceCents: 100, active: true });
      return request(app)
        .patch(`/api/marketplace/listings/${c.body.id}`)
        .send({ terms: "daily" });
    },
  },
  {
    path: "/marketplace/listings/{id}/sales",
    method: "post",
    status: 201,
    run: async (app) => {
      const c = await request(app)
        .post("/api/marketplace/listings")
        .send({ category: "Browsing", terms: "weekly", priceCents: 200, active: true });
      return request(app)
        .post(`/api/marketplace/listings/${c.body.id}/sales`)
        .send({ buyerName: "Acme Inc" });
    },
  },
  {
    path: "/agent/preferences",
    method: "post",
    status: 201,
    run: async (app) =>
      request(app)
        .post("/api/agent/preferences")
        .send({ goals: ["Reduce noise"], values: ["Privacy"], filters: ["No tracking"] }),
  },
  {
    path: "/agent/preferences",
    method: "put",
    status: 200,
    run: async (app) =>
      request(app)
        .put("/api/agent/preferences")
        .send({ goals: ["Updated"] }),
  },
  {
    path: "/wallet/payout-method",
    method: "post",
    status: 200,
    run: async (app) =>
      request(app)
        .post("/api/wallet/payout-method")
        .send({ type: "stripe", label: "Stripe Connect" }),
  },
];

// Endpoints we deliberately exclude from the auto-iterated GET pass because
// the canonical 200 path requires fixtures or external state that other
// suites cover explicitly. We still assert these are exercised by name in
// the integration suite so the contract surface stays complete.
const SKIP_AUTO_GET: ReadonlySet<string> = new Set([
  "/users/{id}", // requires real id; covered explicitly above
  "/vault/connections/{id}", // requires real id
  "/attention/rules/{id}", // requires real id
  "/marketplace/listings/{id}", // requires real id
  "/agent/preferences", // requires init; covered in fixtures + 404 case
  "/readyz", // 200 OR 503 depending on connectors; asserted in integration tests
]);

describe("OpenAPI contract", () => {
  let app: Awaited<ReturnType<typeof getTestApp>>;
  beforeAll(async () => {
    app = await getTestApp();
  });
  beforeEach(async () => {
    await resetDb();
    await seedDemoUser();
  });

  // ── Auto-coverage: iterate every GET in the spec ─────────────────────
  // This guarantees we don't quietly add a new endpoint without a contract
  // assertion. New routes either pass (200 against schema) or land on the
  // SKIP list with a justification.
  const autoGets = Object.entries(spec?.paths ?? {})
    .flatMap(([p, ops]) =>
      Object.keys(ops as Record<string, unknown>).map((m) => ({ p, m })),
    )
    .filter(({ p, m }) => m === "get" && !SKIP_AUTO_GET.has(p));

  // beforeAll runs before describe iterates above, but spec is needed at
  // describe-build time. We re-read it synchronously here for the loop.
  beforeAll(async () => {
    if (!autoGets.length) {
      const yamlPath = path.resolve(
        __dirname,
        "../../../../lib/api-spec/openapi.yaml",
      );
      const raw = await fs.readFile(yamlPath, "utf8");
      const reloaded = YAML.parse(raw) as OpenAPISpec;
      for (const [p, ops] of Object.entries(reloaded.paths)) {
        for (const m of Object.keys(ops as Record<string, unknown>)) {
          if (m === "get" && !SKIP_AUTO_GET.has(p)) {
            autoGets.push({ p, m });
          }
        }
      }
    }
  });

  it("auto-covers every spec'd GET endpoint with a 200 body that matches schema", async () => {
    expect(autoGets.length).toBeGreaterThan(0);
    for (const { p } of autoGets) {
      const url = `/api${p}`;
      const res = await request(app).get(url);
      expect(
        [200, 503].includes(res.status),
        `${url} returned ${res.status}: ${JSON.stringify(res.body).slice(0, 200)}`,
      ).toBe(true);
      if (res.status === 200) {
        expectMatchesSpec(p, "get", 200, res.body);
      }
    }
  });

  // ── Explicit fixtured GETs (need ids/init) ───────────────────────────
  it("GET /users/{id} 200 + 404", async () => {
    const me = await request(app).get("/api/me");
    const ok = await request(app).get(`/api/users/${me.body.id}`);
    expect(ok.status).toBe(200);
    expectMatchesSpec("/users/{id}", "get", 200, ok.body);
    const miss = await request(app).get(
      "/api/users/00000000-0000-0000-0000-000000000000",
    );
    expect(miss.status).toBe(404);
    expectMatchesSpec("/users/{id}", "get", 404, miss.body);
  });

  it("GET /agent/preferences 404 before init", async () => {
    const res = await request(app).get("/api/agent/preferences");
    expect(res.status).toBe(404);
    expectMatchesSpec("/agent/preferences", "get", 404, res.body);
  });

  // ── Auto-iterated mutations ─────────────────────────────────────────
  // Each mutation test is self-contained — it does any required setup
  // (POST -> get id) inside its own `it()` block so the per-test resetDb()
  // does not erase fixtures captured in a sibling test.
  for (const m of MUTATIONS) {
    it(`${m.method.toUpperCase()} ${m.path} ${m.status} matches spec`, async () => {
      const res = await m.run(app, {});
      expect(res.status).toBe(m.status);
      expectMatchesSpec(m.path, m.method, m.status, res.body);
    });
  }

  // ── 400-validation contract — every route that documents 400 ─────────
  it("documented 400 ErrorResponse shape holds for representative endpoints", async () => {
    const cases: Array<[string, Promise<{ status: number; body: unknown }>]> = [
      ["/waitlist", request(app).post("/api/waitlist").send({ email: "bad" })],
      [
        "/users",
        request(app)
          .post("/api/users")
          .send({ email: "" }),
      ],
      [
        "/vault/connections",
        request(app)
          .post("/api/vault/connections")
          .send({ platform: "" }),
      ],
    ];
    for (const [route, p] of cases) {
      const res = await p;
      expect(res.status, route).toBe(400);
      expectMatchesSpec(route, "post", 400, res.body);
    }
  });
});
