import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Drift gate between docs/runbooks/launch-checklist.md (table A —
 * "Operator-provided secrets") and the boot-time validator in
 * src/lib/env.ts. The two MUST list the same secret names; if they
 * drift, /api/version/healthz might be green but production boot will
 * surprise-fail or, worse, ship with a missing secret silently allowed.
 *
 * The contract is intentionally narrow: only the secrets in **table A**
 * of section 2 of the runbook are operator-provided and validated at
 * boot. Table B (build-pipeline metadata) and table C (optional flags)
 * are excluded by design — see the runbook for why.
 */

function repoRoot(): string {
  // tests/ lives one level under api-server, which lives two levels
  // under the repo root.
  return path.resolve(__dirname, "..", "..", "..", "..");
}

function parseTableASecrets(): string[] {
  const md = readFileSync(
    path.join(repoRoot(), "docs", "runbooks", "launch-checklist.md"),
    "utf8",
  );
  // Slice from the table A heading to the next subsection heading.
  const startIdx = md.indexOf("### A. Operator-provided secrets");
  const endIdx = md.indexOf("### B. ", startIdx);
  expect(startIdx, "table A heading missing from launch-checklist.md").toBeGreaterThan(-1);
  expect(endIdx, "table B heading missing from launch-checklist.md").toBeGreaterThan(startIdx);
  const slice = md.slice(startIdx, endIdx);
  // Capture the literal `NAME` from each `| \`NAME\` |` row.
  const re = /\|\s*`([A-Z][A-Z0-9_]*)`/g;
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(slice)) !== null) found.add(m[1]);
  return [...found].sort();
}

function parseValidatorRequiredSecrets(): string[] {
  const src = readFileSync(
    path.join(repoRoot(), "artifacts", "api-server", "src", "lib", "env.ts"),
    "utf8",
  );
  // Find the `requiredProdSecrets: Array<...>` block and pull the
  // first string in each tuple — the env var name.
  const startIdx = src.indexOf("const requiredProdSecrets");
  expect(startIdx, "requiredProdSecrets array not found in env.ts").toBeGreaterThan(-1);
  const endIdx = src.indexOf("];", startIdx);
  expect(endIdx).toBeGreaterThan(startIdx);
  const slice = src.slice(startIdx, endIdx);
  const re = /\["([A-Z][A-Z0-9_]*)",\s*/g;
  const found = new Set<string>();
  let m: RegExpExecArray | null;
  while ((m = re.exec(slice)) !== null) found.add(m[1]);
  return [...found].sort();
}

describe("Launch checklist ↔ env validator drift gate", () => {
  it("table A 'Operator-provided secrets' matches env.ts requiredProdSecrets", () => {
    const docList = parseTableASecrets();
    const codeList = parseValidatorRequiredSecrets();

    // DATABASE_URL is enforced by the zod schema's `.min(1)` on the
    // base field rather than by the requiredProdSecrets block (it's
    // required in every environment, not just prod). WEB_ORIGINS is
    // enforced by a dedicated isProd check immediately above the
    // block. Both still appear in the runbook, so we exclude them
    // from the cross-check rather than weakening the gate.
    const docExclusions = new Set(["DATABASE_URL", "WEB_ORIGINS"]);
    const expectedFromDoc = docList.filter((n) => !docExclusions.has(n));

    expect(
      codeList,
      `requiredProdSecrets in env.ts must match table A of launch-checklist.md ` +
        `(excluding DATABASE_URL + WEB_ORIGINS which are enforced separately).`,
    ).toEqual(expectedFromDoc);
  });
});
