import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";

/**
 * Single source of truth for release metadata at runtime.
 *
 * The build pipeline (`build.mjs`) writes `dist/release.json` next to
 * the bundled entry. At runtime this module reads that file once and
 * caches the result; both `/api/version` and the Sentry release tag
 * resolve through here so the version string in observability tools
 * always matches what `/api/version` reports.
 *
 * Resolution order (first non-empty wins):
 *   1. `dist/release.json` — written deterministically by build.mjs.
 *   2. `RELEASE_VERSION` / `RELEASE_SHA` / `RELEASE_BUILT_AT` env vars
 *      — escape hatch for ad-hoc runs (e.g. `tsx src/index.ts`) and
 *      for tests that don't go through the bundle.
 *   3. The literal string `"unknown"` — surfaces in `/api/version`
 *      which the smoke suite asserts MUST NOT appear in deployed
 *      builds. This guarantees a misconfigured release pipeline can't
 *      silently ship.
 */
export type ReleaseInfo = {
  version: string;
  sha: string;
  builtAt: string;
};

let cached: ReleaseInfo | null = null;

function readReleaseFile(): Partial<ReleaseInfo> {
  try {
    // In ESM-bundled output, import.meta.url resolves to the dist/*.mjs
    // file location. release.json is written into the same dir.
    const here = path.dirname(fileURLToPath(import.meta.url));
    const releasePath = path.join(here, "release.json");
    const raw = readFileSync(releasePath, "utf8");
    const parsed = JSON.parse(raw) as Partial<ReleaseInfo>;
    return parsed;
  } catch {
    return {};
  }
}

export function getRelease(): ReleaseInfo {
  if (cached) return cached;
  const file = readReleaseFile();
  cached = {
    version: file.version || process.env.RELEASE_VERSION || "unknown",
    sha: file.sha || process.env.RELEASE_SHA || "unknown",
    builtAt: file.builtAt || process.env.RELEASE_BUILT_AT || "unknown",
  };
  return cached;
}

/** Test-only — clear the cache so unit tests can assert resolution. */
export function _resetReleaseCacheForTests(): void {
  cached = null;
}
