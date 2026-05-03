import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
} from "node:crypto";

const ALGO = "aes-256-gcm";
const IV_BYTES = 12;
const KEY_BYTES = 32;
const VERSION = 1;

let cachedKey: Buffer | null = null;
let warnedDevFallback = false;

function decodeKey(raw: string): Buffer {
  const trimmed = raw.trim();
  let buf: Buffer;
  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length === KEY_BYTES * 2) {
    buf = Buffer.from(trimmed, "hex");
  } else {
    try {
      buf = Buffer.from(trimmed, "base64");
    } catch {
      throw new Error(
        `DATA_ENCRYPTION_KEY must be ${KEY_BYTES} bytes encoded as base64 or hex.`,
      );
    }
  }
  if (buf.length !== KEY_BYTES) {
    throw new Error(
      `DATA_ENCRYPTION_KEY must decode to ${KEY_BYTES} bytes (got ${buf.length}).`,
    );
  }
  return buf;
}

/**
 * Resolve the AES-256 master key.
 *
 * - Production: DATA_ENCRYPTION_KEY env is required. We fail loudly if missing
 *   or wrong length so a misconfigured deploy never silently writes plaintext.
 * - Development / test: if DATA_ENCRYPTION_KEY is unset we derive a stable
 *   per-machine key from DATABASE_URL so a fresh `pnpm install` works without
 *   manual setup. We log a one-time WARNING — this key is NOT safe for prod.
 */
export function getEncryptionKey(): Buffer {
  if (cachedKey) return cachedKey;

  const raw = process.env.DATA_ENCRYPTION_KEY;
  const isProd = process.env.NODE_ENV === "production";

  if (raw && raw.length > 0) {
    cachedKey = decodeKey(raw);
    return cachedKey;
  }

  if (isProd) {
    throw new Error(
      "DATA_ENCRYPTION_KEY is required in production. Generate one with `openssl rand -base64 32` and set it as a secret.",
    );
  }

  // Dev fallback — derive a deterministic key from DATABASE_URL so the same
  // dev DB always decrypts. This is intentionally NOT random; we want
  // re-encrypt cycles across restarts to be unnecessary.
  if (!warnedDevFallback) {
    // eslint-disable-next-line no-console
    console.warn(
      "[encryption] DATA_ENCRYPTION_KEY not set — using a derived dev-only key. Set DATA_ENCRYPTION_KEY before deploying to production.",
    );
    warnedDevFallback = true;
  }
  const seed = process.env.DATABASE_URL ?? "anti-platform-dev-fallback";
  cachedKey = createHash("sha256").update(`dev-key:${seed}`).digest();
  return cachedKey;
}

/** Eager validation at boot. Call once from server startup to fail fast. */
export function assertEncryptionConfigured(): void {
  getEncryptionKey();
}

/**
 * Encrypt a UTF-8 string with AES-256-GCM. Output format:
 *   `v1:<iv-b64>:<ciphertext-b64>:<tag-b64>`
 * The version prefix lets us rotate algorithms in the future.
 */
export function encrypt(plaintext: string): string {
  if (typeof plaintext !== "string") {
    throw new TypeError("encrypt() expects a string");
  }
  const key = getEncryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ALGO, key, iv);
  const ct = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v${VERSION}:${iv.toString("base64")}:${ct.toString("base64")}:${tag.toString("base64")}`;
}

export function decrypt(payload: string): string {
  if (typeof payload !== "string" || !payload.startsWith("v")) {
    throw new Error("decrypt(): malformed ciphertext (missing version prefix)");
  }
  const parts = payload.split(":");
  if (parts.length !== 4) {
    throw new Error("decrypt(): malformed ciphertext (expected 4 segments)");
  }
  const [vTag, ivB64, ctB64, tagB64] = parts;
  const version = Number(vTag.slice(1));
  if (version !== VERSION) {
    throw new Error(`decrypt(): unsupported ciphertext version ${vTag}`);
  }
  const key = getEncryptionKey();
  const iv = Buffer.from(ivB64, "base64");
  const ct = Buffer.from(ctB64, "base64");
  const tag = Buffer.from(tagB64, "base64");
  const decipher = createDecipheriv(ALGO, key, iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(ct), decipher.final()]).toString("utf8");
}

/**
 * Deterministic blind index for equality lookups on encrypted columns.
 * Uses HMAC-SHA256 keyed by the master key so the digest leaks nothing
 * without the key, while still being stable for `WHERE hash = ?` queries.
 */
export function blindIndex(plaintext: string): string {
  const key = getEncryptionKey();
  return createHmac("sha256", key).update(plaintext, "utf8").digest("hex");
}
