import { defineConfig, devices } from "@playwright/test";

const API_PORT = Number(process.env.E2E_API_PORT ?? 8080);
const ANTI_PORT = Number(process.env.E2E_ANTI_PORT ?? 19777);
const DASH_PORT = Number(process.env.E2E_DASH_PORT ?? 23183);
const API_BASE = `http://127.0.0.1:${API_PORT}`;

const isCI = !!process.env.CI;

// Smoke runs against an already-deployed environment — never start the
// local stack. Detect via SMOKE_BASE_URL (set by the deploy pipeline)
// or an explicit "--project=smoke" CLI flag. When either is present we
// emit an empty webServer array so Playwright skips local boot entirely.
const isSmokeRun =
  !!process.env.SMOKE_BASE_URL ||
  process.argv.some((a) => a === "smoke" || a.endsWith("=smoke"));

// Single deterministic 32-byte AES key for the e2e api-server boot.
// Real prod uses a real secret; this one only ever sees the test DB.
const E2E_AES_KEY = "GXSikwgYQgaa1fuUEhFJOs3IX+w5KfRrmkRBqCh0rj8=";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30_000,
  expect: { timeout: 10_000 },
  fullyParallel: false,
  workers: 1,
  retries: isCI ? 1 : 0,
  reporter: isCI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    {
      name: "anti-platform",
      testMatch: /waitlist\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://127.0.0.1:${ANTI_PORT}`,
      },
    },
    {
      name: "dashboard",
      // Match dashboard.spec.ts AND journeys.spec.ts (marketplace, agent,
      // settings, vault) — both run against the dashboard origin.
      testMatch: /(dashboard|journeys|signin)\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL: `http://127.0.0.1:${DASH_PORT}`,
      },
    },
    {
      // Post-deploy smoke. Run via `pnpm smoke` against any base URL —
      // typically the freshly-deployed staging or prod environment. Do
      // NOT include in the default e2e run; the deploy pipeline
      // invokes it explicitly with `--project=smoke`.
      name: "smoke",
      testMatch: /smoke\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        baseURL:
          process.env.SMOKE_DASHBOARD_URL ??
          process.env.SMOKE_BASE_URL ??
          `http://127.0.0.1:${DASH_PORT}`,
      },
    },
  ],
  webServer: isSmokeRun ? [] : [
    {
      command: "pnpm --filter @workspace/api-server run dev",
      url: `${API_BASE}/api/healthz`,
      reuseExistingServer: !isCI,
      timeout: 180_000,
      env: {
        PORT: String(API_PORT),
        NODE_ENV: "development",
        RATE_LIMIT_DISABLED: "true",
        LOG_LEVEL: "warn",
        DATA_ENCRYPTION_KEY: E2E_AES_KEY,
        WEB_ORIGINS: `http://127.0.0.1:${ANTI_PORT},http://127.0.0.1:${DASH_PORT}`,
        DATABASE_URL: process.env.DATABASE_URL ?? "",
        // OAuth-mock: e2e drives the real "Connect" button in the
        // dashboard UI. With this flag the api-server returns a
        // canned per-provider profile so the journey is deterministic
        // and CI doesn't need live Replit-managed connectors.
        MOCK_PROVIDERS: "1",
      },
    },
    {
      command: "pnpm --filter @workspace/anti-platform run dev",
      url: `http://127.0.0.1:${ANTI_PORT}/`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
      env: {
        PORT: String(ANTI_PORT),
        BASE_PATH: "/",
        NODE_ENV: "development",
        E2E_API_PROXY: API_BASE,
      },
    },
    {
      command: "pnpm --filter @workspace/dashboard run dev",
      url: `http://127.0.0.1:${DASH_PORT}/app/`,
      reuseExistingServer: !isCI,
      timeout: 120_000,
      env: {
        PORT: String(DASH_PORT),
        BASE_PATH: "/app/",
        NODE_ENV: "development",
        E2E_API_PROXY: API_BASE,
      },
    },
  ],
});
