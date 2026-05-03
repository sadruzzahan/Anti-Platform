import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { getRelease, _resetReleaseCacheForTests } from "../../src/lib/release";

describe("lib/release", () => {
  const originalEnv = { ...process.env };

  beforeEach(() => {
    _resetReleaseCacheForTests();
  });
  afterEach(() => {
    process.env = { ...originalEnv };
    _resetReleaseCacheForTests();
  });

  it("falls back to RELEASE_* env vars when release.json is absent", () => {
    delete process.env.RELEASE_VERSION;
    delete process.env.RELEASE_SHA;
    delete process.env.RELEASE_BUILT_AT;
    process.env.RELEASE_VERSION = "v1.2.3";
    process.env.RELEASE_SHA = "abcdef0";
    process.env.RELEASE_BUILT_AT = "2026-01-01T00:00:00Z";
    const r = getRelease();
    expect(r.version).toBe("v1.2.3");
    expect(r.sha).toBe("abcdef0");
    expect(r.builtAt).toBe("2026-01-01T00:00:00Z");
  });

  it("returns 'unknown' for missing fields so the smoke gate can detect a misconfigured release", () => {
    delete process.env.RELEASE_VERSION;
    delete process.env.RELEASE_SHA;
    delete process.env.RELEASE_BUILT_AT;
    const r = getRelease();
    expect(r.version).toBe("unknown");
    expect(r.sha).toBe("unknown");
    expect(r.builtAt).toBe("unknown");
  });
});
