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
