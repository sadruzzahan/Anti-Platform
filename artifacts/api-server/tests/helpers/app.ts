// Lazy-load the express app so test setup (env, etc.) runs first.
import type { Express } from "express";

let cached: Express | null = null;

export async function getTestApp(): Promise<Express> {
  if (cached) return cached;
  // Force loadEnv() to use our test env.
  const { loadEnv } = await import("../../src/lib/env");
  loadEnv();
  const mod = await import("../../src/app");
  cached = mod.default;
  return cached;
}
