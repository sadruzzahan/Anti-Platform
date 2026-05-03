import { ReplitConnectors } from "@replit/connectors-sdk";

export type SupportedProvider = "gmail" | "github" | "discord";

export const PROVIDER_TO_PLATFORM: Record<SupportedProvider, string> = {
  gmail: "google",
  github: "github",
  discord: "discord",
};

export const SUPPORTED_PROVIDERS: SupportedProvider[] = [
  "gmail",
  "github",
  "discord",
];

const CONNECTOR_NAMES: Record<SupportedProvider, string[]> = {
  gmail: ["google-mail", "gmail"],
  github: ["github"],
  discord: ["discord"],
};

export interface IntegrationProfile {
  externalAccountId: string;
  accountLabel: string;
  dataPointsCount: number;
  details: Record<string, unknown>;
}

const connectors = new ReplitConnectors();

/**
 * `MOCK_PROVIDERS=1` short-circuits the Replit Connectors proxy and returns
 * deterministic canned profiles. This exists for two scenarios:
 *
 *   1. e2e tests (Playwright) drive the real "Connect" button in the
 *      dashboard UI. Without this flag the OAuth-mock path would require
 *      live Replit-managed connectors, which CI cannot provision.
 *   2. Local dev without configured connectors still wants the UI to be
 *      drivable end-to-end.
 *
 * The flag is opt-in and never auto-enabled in production builds — it is
 * read fresh on each call so a test can flip it per-process via env.
 */
function mocksEnabled(): boolean {
  return process.env.MOCK_PROVIDERS === "1";
}

const MOCK_PROFILES: Record<SupportedProvider, IntegrationProfile> = {
  gmail: {
    externalAccountId: "mock-gmail-12345",
    accountLabel: "mock@gmail.test",
    dataPointsCount: 1234,
    details: { messagesTotal: 1234, threadsTotal: 567, mock: true },
  },
  github: {
    externalAccountId: "mock-github-67890",
    accountLabel: "@mock-github-user",
    dataPointsCount: 42,
    details: { public_repos: 10, followers: 20, following: 12, mock: true },
  },
  discord: {
    externalAccountId: "mock-discord-99999",
    accountLabel: "@mock-discord",
    dataPointsCount: 7,
    details: { username: "mock", guildCount: 5, linkedConnections: 2, mock: true },
  },
};

async function proxyJson<T = unknown>(
  connectorName: string,
  path: string,
  reqId?: string,
): Promise<T> {
  const headers: Record<string, string> = {};
  if (reqId) headers["x-request-id"] = reqId;
  const res = await connectors.proxy(connectorName, path, {
    method: "GET",
    headers,
  });
  if (!res.ok) {
    const text = await res.text().catch(() => "");
    throw new Error(
      `Provider request failed (${res.status}): ${text.slice(0, 200)}`,
    );
  }
  return (await res.json()) as T;
}

const PROBE_PATH: Record<SupportedProvider, string> = {
  gmail: "/gmail/v1/users/me/labels",
  github: "/user",
  discord: "/api/users/@me",
};

const availabilityCache = new Map<
  SupportedProvider,
  { value: boolean; expiresAt: number }
>();
const CACHE_TTL_MS = 30_000;

export async function isProviderAvailable(
  provider: SupportedProvider,
  reqId?: string,
): Promise<boolean> {
  if (mocksEnabled()) return true;
  const cached = availabilityCache.get(provider);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const headers: Record<string, string> = reqId
    ? { "x-request-id": reqId }
    : {};
  const names = CONNECTOR_NAMES[provider];
  let available = false;
  for (const name of names) {
    try {
      const res = await connectors.proxy(name, PROBE_PATH[provider], {
        method: "GET",
        headers,
      });
      if (res.status !== 401) {
        await res.text().catch(() => "");
        available = true;
        break;
      }
      await res.text().catch(() => "");
    } catch {
      /* try next name */
    }
  }
  availabilityCache.set(provider, {
    value: available,
    expiresAt: Date.now() + CACHE_TTL_MS,
  });
  return available;
}

/**
 * Probe every supported provider with a strict per-provider timeout.
 * Used by /readyz so a slow upstream cannot hang the readiness check.
 *
 * Returns one entry per provider with `ok: boolean` (cache hits count as ok
 * if previously available). Never throws — always resolves so the readiness
 * route can decide whether to fail the response.
 */
export async function probeAllProviders(
  perProbeTimeoutMs = 1500,
  reqId?: string,
): Promise<Array<{ provider: SupportedProvider; ok: boolean; error?: string }>> {
  return Promise.all(
    SUPPORTED_PROVIDERS.map(async (provider) => {
      try {
        const ok = await Promise.race([
          isProviderAvailable(provider, reqId),
          new Promise<boolean>((_, reject) =>
            setTimeout(
              () => reject(new Error(`probe timeout (${perProbeTimeoutMs}ms)`)),
              perProbeTimeoutMs,
            ),
          ),
        ]);
        return { provider, ok };
      } catch (err) {
        return {
          provider,
          ok: false,
          error: err instanceof Error ? err.message : String(err),
        };
      }
    }),
  );
}

export async function fetchProviderProfile(
  provider: SupportedProvider,
  reqId?: string,
): Promise<IntegrationProfile> {
  if (mocksEnabled()) {
    // Return a deterministic per-provider profile so e2e and local dev can
    // drive the real "Connect" button end-to-end without live OAuth.
    return MOCK_PROFILES[provider];
  }
  if (provider === "gmail") {
    const labels = await proxyJson<{
      labels: Array<{
        id: string;
        name: string;
        type: "system" | "user";
      }>;
    }>("google-mail", "/gmail/v1/users/me/labels", reqId);
    const total = labels.labels?.length ?? 0;
    const userLabels =
      labels.labels?.filter((l) => l.type === "user").length ?? 0;
    const systemLabels = total - userLabels;
    const externalAccountId =
      labels.labels?.find((l) => l.id === "INBOX")?.id ?? "gmail-account";
    return {
      externalAccountId,
      accountLabel: `Gmail (${total} labels)`,
      dataPointsCount: total,
      details: { totalLabels: total, userLabels, systemLabels },
    };
  }

  if (provider === "github") {
    const user = await proxyJson<{
      id: number;
      login: string;
      public_repos: number;
      followers: number;
      following: number;
      public_gists: number;
    }>("github", "/user", reqId);
    return {
      externalAccountId: String(user.id),
      accountLabel: `@${user.login}`,
      dataPointsCount:
        (user.public_repos ?? 0) +
        (user.followers ?? 0) +
        (user.following ?? 0) +
        (user.public_gists ?? 0),
      details: {
        public_repos: user.public_repos,
        followers: user.followers,
        following: user.following,
        public_gists: user.public_gists,
      },
    };
  }

  if (provider === "discord") {
    const me = await proxyJson<{
      id: string;
      username: string;
      global_name?: string;
      discriminator?: string;
    }>("discord", "/api/users/@me", reqId);
    let guildCount = 0;
    let connectionsCount = 0;
    try {
      const guilds = await proxyJson<Array<{ id: string }>>(
        "discord",
        "/api/users/@me/guilds",
        reqId,
      );
      guildCount = guilds.length;
    } catch {}
    try {
      const conns = await proxyJson<Array<{ id: string }>>(
        "discord",
        "/api/users/@me/connections",
        reqId,
      );
      connectionsCount = conns.length;
    } catch {}
    const handle = me.global_name ?? me.username;
    return {
      externalAccountId: me.id,
      accountLabel: `@${handle}`,
      dataPointsCount: guildCount + connectionsCount,
      details: {
        username: me.username,
        global_name: me.global_name,
        guildCount,
        linkedConnections: connectionsCount,
      },
    };
  }

  throw new Error(`Unsupported provider: ${provider}`);
}

export type RevocationStatus =
  | { status: "revoked"; provider: SupportedProvider }
  | {
      status: "unsupported";
      provider: SupportedProvider;
      reason: string;
      revocationUrl: string;
    }
  | { status: "failed"; provider: SupportedProvider; reason: string };

const REPLIT_CONNECTIONS_URL = "https://replit.com/account#connections";

/**
 * Attempt to revoke the upstream OAuth grant for the given provider.
 *
 * Replit-managed connectors hold the OAuth client_id/client_secret at the
 * platform level, not inside this app. That asymmetry means:
 *
 * - Google: revocation is an open endpoint that accepts just the access
 *   token — we call it directly and the grant is genuinely revoked at
 *   Google's end. (status=revoked)
 * - GitHub & Discord: per-token revoke requires HTTP Basic auth with the
 *   OAuth app's client_id + client_secret, which the proxy does not expose.
 *   We cannot programmatically revoke from inside this Repl. The local
 *   connection row IS deleted, and the user is directed to fully revoke
 *   at https://replit.com/account#connections. (status=unsupported)
 *
 * The frontend surfaces the returned status verbatim so the user is told
 * the truth about what happened upstream.
 */
export async function revokeProviderGrant(
  provider: SupportedProvider,
  reqId?: string,
): Promise<RevocationStatus> {
  if (provider === "gmail") {
    try {
      const headers = await connectors.getProxyHeaders("google-mail");
      const auth = headers["Authorization"] || headers["authorization"];
      const token = auth?.replace(/^Bearer\s+/i, "");
      if (!token) {
        return {
          status: "failed",
          provider,
          reason: "No active access token to revoke.",
        };
      }
      const fetchHeaders: Record<string, string> = {
        "Content-Type": "application/x-www-form-urlencoded",
      };
      if (reqId) fetchHeaders["x-request-id"] = reqId;
      const res = await fetch(
        `https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(token)}`,
        {
          method: "POST",
          headers: fetchHeaders,
        },
      );
      if (res.ok) {
        availabilityCache.delete(provider);
        return { status: "revoked", provider };
      }
      const body = await res.text().catch(() => "");
      return {
        status: "failed",
        provider,
        reason: `Google rejected revoke (${res.status}): ${body.slice(0, 120)}`,
      };
    } catch (err) {
      return {
        status: "failed",
        provider,
        reason: (err as Error).message,
      };
    }
  }

  if (provider === "github") {
    availabilityCache.delete(provider);
    return {
      status: "unsupported",
      provider,
      revocationUrl: REPLIT_CONNECTIONS_URL,
      reason:
        "GitHub per-token revoke requires OAuth app credentials held by Replit. Local data is deleted — open the revoke link to fully revoke the OAuth grant.",
    };
  }

  // discord
  availabilityCache.delete(provider);
  return {
    status: "unsupported",
    provider,
    revocationUrl: REPLIT_CONNECTIONS_URL,
    reason:
      "Discord per-token revoke requires OAuth app credentials held by Replit. Local data is deleted — open the revoke link to fully revoke the OAuth grant.",
  };
}
