import { z } from "zod";

const csv = (v: string | undefined): string[] =>
  (v ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const EnvSchema = z.object({
  NODE_ENV: z
    .enum(["development", "test", "production"])
    .default("development"),
  PORT: z
    .string()
    .min(1, "PORT is required")
    .refine((v) => Number.isInteger(Number(v)) && Number(v) > 0, {
      message: "PORT must be a positive integer",
    }),
  DATABASE_URL: z.string().min(1, "DATABASE_URL is required"),
  LOG_LEVEL: z
    .enum(["fatal", "error", "warn", "info", "debug", "trace", "silent"])
    .optional(),

  WEB_ORIGINS: z.string().optional(),
  BODY_LIMIT: z.string().default("100kb"),
  TRUST_PROXY: z.string().optional(),

  SENTRY_DSN: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  RELEASE_VERSION: z.string().optional(),
  RELEASE_SHA: z.string().optional(),
  RELEASE_BUILT_AT: z.string().optional(),

  // Optional log-shipping endpoint (Better Stack / Logtail / Vector). When
  // set, lib/logger.ts forwards JSON-line logs to this HTTPS endpoint with
  // LOG_DESTINATION_TOKEN as a Bearer token. Boot fails if URL is set but
  // token is missing — silent log loss is far worse than a noisy boot.
  LOG_DESTINATION_URL: z.string().url().optional().or(z.literal("").transform(() => undefined)),
  LOG_DESTINATION_TOKEN: z.string().optional(),

  RATE_LIMIT_DISABLED: z
    .enum(["true", "false"])
    .default("false")
    .transform((v) => v === "true"),
});

export type Env = z.infer<typeof EnvSchema> & {
  PORT_NUM: number;
  WEB_ORIGINS_LIST: string[];
  IS_PRODUCTION: boolean;
};

let cachedEnv: Env | null = null;

/**
 * Validate process.env at boot. On failure, prints every missing/invalid
 * variable and throws — caller (index.ts) exits the process with code 1.
 */
export function loadEnv(): Env {
  if (cachedEnv) return cachedEnv;

  const parsed = EnvSchema.safeParse(process.env);
  if (!parsed.success) {
    const lines = parsed.error.issues.map(
      (i) => `  - ${i.path.join(".") || "(root)"}: ${i.message}`,
    );
    throw new Error(
      `Invalid environment configuration:\n${lines.join("\n")}`,
    );
  }

  const data = parsed.data;
  const isProd = data.NODE_ENV === "production";

  const originsList = csv(data.WEB_ORIGINS);

  // In production, WEB_ORIGINS is mandatory and must contain at least one
  // non-empty origin. A whitespace-only value (e.g. WEB_ORIGINS=", ,") would
  // otherwise pass and silently produce an empty allow-list — locking out
  // every legitimate browser client.
  if (isProd && originsList.length === 0) {
    throw new Error(
      "WEB_ORIGINS must contain at least one origin in production (comma-separated list).",
    );
  }

  // Production secrets audit — fail fast if any merge-blocking var is
  // missing. Each required secret here MUST also be listed in
  // docs/runbooks/launch-checklist.md § "Required production secrets".
  // The launch-checklist test (artifacts/api-server tests/contract/
  // launch-checklist.test.ts) parses both lists and fails CI on drift.
  //
  // RELEASE_* env vars are NOT in this required list because the build
  // pipeline bakes them into dist/release.json — getRelease() reads
  // from that file at runtime. The launch-checklist documents them
  // separately as "set by the build pipeline" rather than as
  // operator-provided secrets.
  if (isProd) {
    const requiredProdSecrets: Array<[string, string | undefined]> = [
      ["DATA_ENCRYPTION_KEY", process.env.DATA_ENCRYPTION_KEY],
      ["SENTRY_DSN", data.SENTRY_DSN],
    ];
    const missing = requiredProdSecrets
      .filter(([, v]) => !v || v.length === 0)
      .map(([k]) => k);
    if (missing.length > 0) {
      throw new Error(
        `Missing required production secrets: ${missing.join(", ")}. ` +
          `See docs/runbooks/launch-checklist.md for the full list.`,
      );
    }
  }

  // If a log destination URL is set we MUST have a token. The actual
  // pino transport wiring is intentionally not implemented in this
  // task (Task #22 ships the validator + runbooks; the transport ships
  // with the dedicated log-shipping task). Treating both env vars as
  // optional-but-paired here means the contract is enforced now and
  // the transport can be added without a follow-up env-validation PR.
  if (data.LOG_DESTINATION_URL && !data.LOG_DESTINATION_TOKEN) {
    throw new Error(
      "LOG_DESTINATION_URL is set but LOG_DESTINATION_TOKEN is missing.",
    );
  }

  cachedEnv = {
    ...data,
    PORT_NUM: Number(data.PORT),
    WEB_ORIGINS_LIST: originsList,
    IS_PRODUCTION: isProd,
  };

  return cachedEnv;
}

/**
 * Read the cached env. Must be called only after loadEnv() has succeeded;
 * throws otherwise to surface ordering bugs immediately.
 */
export function env(): Env {
  if (!cachedEnv) {
    throw new Error(
      "env() called before loadEnv() — call loadEnv() at boot first.",
    );
  }
  return cachedEnv;
}
