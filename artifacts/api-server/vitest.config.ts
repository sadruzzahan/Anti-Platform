import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    globals: false,
    environment: "node",
    include: ["tests/**/*.test.ts"],
    setupFiles: ["tests/setup.ts"],
    // Tests share a single Postgres; serialize file execution so per-file
    // truncate doesn't race another file mid-write.
    pool: "forks",
    forks: { singleFork: true },
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov"],
      // Cover both the api-server source and the shared workspace libs that
      // it consumes (lib/db drives encryption, schema, blind-index helpers).
      // CI rejects merges that drop below the per-glob thresholds below.
      include: ["src/**/*.ts", "../../lib/db/src/**/*.ts"],
      exclude: [
        "src/index.ts",
        "src/types/**",
        "src/lib/sentry.ts",
        "src/lib/logger.ts",
        "../../lib/db/src/migrate.ts",
        "../../lib/db/src/seed.ts",
        "../../lib/db/src/schema/**",
      ],
      thresholds: {
        // Global floor across api-server src + lib/db src.
        lines: 70,
        functions: 70,
        branches: 60,
        statements: 70,
        // Per-glob floors so a regression in lib/db cannot be masked by
        // high coverage in src/. Both globs MUST hit the gate.
        "src/**/*.ts": {
          lines: 70,
          functions: 70,
          branches: 60,
          statements: 70,
        },
        "../../lib/db/src/**/*.ts": {
          lines: 70,
          functions: 70,
          branches: 60,
          statements: 70,
        },
      },
    },
  },
});
