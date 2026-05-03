import { Router, type IRouter } from "express";
import { and, desc, eq, isNull, sql } from "drizzle-orm";
import {
  blindIndex,
  db,
  decrypt,
  encrypt,
  vaultActivityTable,
  vaultConnectionsTable,
  type VaultConnection,
} from "@workspace/db";
import {
  CreateVaultConnectionBody,
  UpdateVaultConnectionBody,
  GetVaultActivityQueryParams,
} from "@workspace/api-zod";
import { z } from "zod";
import { badRequest, notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";
import {
  fetchProviderProfile,
  isProviderAvailable,
  PROVIDER_TO_PLATFORM,
  revokeProviderGrant,
  SUPPORTED_PROVIDERS,
  SupportedProvider,
} from "../lib/integrations";
import { integrationsProbeRateLimit } from "../lib/rate-limits-config";

const reqIdOf = (r: { id?: unknown }): string | undefined =>
  typeof r.id === "string" ? r.id : undefined;

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });
const providerParam = z.object({
  provider: z.enum(["gmail", "github", "discord"]),
});

const PROVIDER_DISPLAY: Record<SupportedProvider, string> = {
  gmail: "Gmail",
  github: "GitHub",
  discord: "Discord",
};

const aliveConn = (userId: string, id?: string) =>
  id
    ? and(
        eq(vaultConnectionsTable.id, id),
        eq(vaultConnectionsTable.userId, userId),
        isNull(vaultConnectionsTable.deletedAt),
      )
    : and(
        eq(vaultConnectionsTable.userId, userId),
        isNull(vaultConnectionsTable.deletedAt),
      );

/**
 * Strip the encrypted blind-index columns from API responses and replace the
 * encrypted external account id with its decrypted plaintext (or null).
 *
 * Done at the response boundary so callers never accidentally leak ciphertext
 * over the wire and can't depend on the on-disk shape.
 */
function presentConnection(row: VaultConnection) {
  const { externalAccountIdEncrypted, externalAccountIdHash, ...rest } = row;
  let externalAccountId: string | null = null;
  if (externalAccountIdEncrypted) {
    try {
      externalAccountId = decrypt(externalAccountIdEncrypted);
    } catch (err) {
      // Don't fail the whole request if a single row has bad ciphertext —
      // log and surface null so the operator can investigate.
      // eslint-disable-next-line no-console
      console.error("[vault] failed to decrypt external_account_id", {
        connectionId: row.id,
        err: (err as Error).message,
      });
    }
  }
  return { ...rest, externalAccountId };
}

router.get("/vault/connections", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(aliveConn(userId))
    .orderBy(desc(vaultConnectionsTable.connectedAt));
  return res.json(rows.map(presentConnection));
});

router.get("/vault/connections/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(aliveConn(userId, p.data.id))
    .limit(1);
  if (!rows.length) return notFound(res);
  return res.json(presentConnection(rows[0]));
});

router.post("/vault/connections", async (req, res) => {
  const data = parseOrFail(CreateVaultConnectionBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .insert(vaultConnectionsTable)
    .values({
      userId,
      platform: data.platform,
      accountLabel: data.accountLabel,
      status: data.status ?? "connected",
    })
    .returning();
  await db.insert(vaultActivityTable).values({
    userId,
    connectionId: row.id,
    platform: row.platform,
    eventType: "connected",
    message: `Connected ${row.platform} (${row.accountLabel}).`,
  });
  return res.status(201).json(presentConnection(row));
});

router.patch("/vault/connections/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const data = parseOrFail(UpdateVaultConnectionBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .update(vaultConnectionsTable)
    .set(data)
    .where(aliveConn(userId, p.data.id))
    .returning();
  if (!row) return notFound(res);
  if (data.status) {
    await db.insert(vaultActivityTable).values({
      userId,
      connectionId: row.id,
      platform: row.platform,
      eventType: data.status,
      message: `${row.platform} status changed to ${data.status}.`,
    });
  }
  return res.json(presentConnection(row));
});

router.delete("/vault/connections/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const existing = await db
    .select()
    .from(vaultConnectionsTable)
    .where(aliveConn(userId, p.data.id))
    .limit(1);
  if (!existing.length) return notFound(res);
  const conn = existing[0];

  let revocation: Awaited<ReturnType<typeof revokeProviderGrant>> | null = null;
  if (conn.provider) {
    revocation = await revokeProviderGrant(
      conn.provider as SupportedProvider,
      reqIdOf(req),
    );
  }

  // Soft-delete: keeps audit trail and the linked vault_activity rows
  // intact (the activity row's connection_id FK points at this id).
  await db
    .update(vaultConnectionsTable)
    .set({ deletedAt: new Date(), status: "revoked" })
    .where(
      and(
        eq(vaultConnectionsTable.id, conn.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    );

  let activityMessage: string;
  if (!conn.provider) {
    activityMessage = `Removed ${conn.platform} connection.`;
  } else {
    const display = PROVIDER_DISPLAY[conn.provider as SupportedProvider];
    if (revocation?.status === "revoked") {
      activityMessage = `Revoked ${display} OAuth grant at upstream provider and removed connection.`;
    } else if (revocation?.status === "unsupported") {
      activityMessage = `Removed ${display} connection. Provider does not support programmatic token revoke — disconnect from your Replit account to fully revoke.`;
    } else {
      activityMessage = `Removed ${display} connection. Upstream revoke attempt failed: ${revocation?.reason ?? "unknown error"}.`;
    }
  }
  await db.insert(vaultActivityTable).values({
    userId,
    platform: conn.platform,
    eventType: "revoked",
    message: activityMessage,
  });
  return res.json({
    deleted: true,
    revocation,
  });
});

router.get("/vault/activity", async (req, res) => {
  const params = GetVaultActivityQueryParams.safeParse(req.query);
  if (!params.success) return badRequest(res, "Invalid query");
  const userId = await getDemoUserId();
  const limit = params.data.limit ?? 20;
  const rows = await db
    .select()
    .from(vaultActivityTable)
    .where(
      and(
        eq(vaultActivityTable.userId, userId),
        isNull(vaultActivityTable.deletedAt),
      ),
    )
    .orderBy(desc(vaultActivityTable.createdAt))
    .limit(limit);
  return res.json(rows);
});

router.get(
  "/vault/integrations",
  integrationsProbeRateLimit,
  async (req, res) => {
    const reqId = reqIdOf(req);
    const results = await Promise.all(
      SUPPORTED_PROVIDERS.map(async (provider) => ({
        provider,
        platform: PROVIDER_TO_PLATFORM[provider],
        displayName: PROVIDER_DISPLAY[provider],
        available: await isProviderAvailable(provider, reqId),
      })),
    );
    return res.json(results);
  },
);

router.post("/vault/integrations/:provider/connect", async (req, res) => {
  const p = providerParam.safeParse(req.params);
  if (!p.success) return badRequest(res, "Unsupported provider");
  const provider = p.data.provider;
  const userId = await getDemoUserId();
  const platform = PROVIDER_TO_PLATFORM[provider];

  let profile;
  try {
    profile = await fetchProviderProfile(provider, reqIdOf(req));
  } catch (err) {
    return res.status(503).json({
      error: `Could not reach ${PROVIDER_DISPLAY[provider]}. Make sure the integration is connected in Replit. (${(err as Error).message})`,
    });
  }

  // Equality lookup uses the keyed blind index so we can upsert without ever
  // querying by plaintext (and without leaking the upstream account id to a
  // pg_stat_statements snapshot).
  const externalAccountIdHash = blindIndex(profile.externalAccountId);
  const externalAccountIdEncrypted = encrypt(profile.externalAccountId);

  // Atomic upsert backed by the partial unique index
  // `vault_connections_provider_identity_idx` (live rows only). Two
  // concurrent connect requests for the same (user, provider, upstream
  // account) collapse into a single live row instead of racing into two.
  const [row] = await db
    .insert(vaultConnectionsTable)
    .values({
      userId,
      platform,
      accountLabel: profile.accountLabel,
      status: "connected",
      dataPointsCount: profile.dataPointsCount,
      provider,
      externalAccountIdEncrypted,
      externalAccountIdHash,
      lastSyncedAt: new Date(),
    })
    .onConflictDoUpdate({
      target: [
        vaultConnectionsTable.userId,
        vaultConnectionsTable.provider,
        vaultConnectionsTable.externalAccountIdHash,
      ],
      targetWhere: sql`${vaultConnectionsTable.deletedAt} IS NULL AND ${vaultConnectionsTable.externalAccountIdHash} IS NOT NULL`,
      set: {
        accountLabel: profile.accountLabel,
        status: "connected",
        dataPointsCount: profile.dataPointsCount,
        externalAccountIdEncrypted,
        lastSyncedAt: new Date(),
      },
    })
    .returning();

  await db.insert(vaultActivityTable).values({
    userId,
    connectionId: row.id,
    platform,
    eventType: "connected",
    message: `Connected ${PROVIDER_DISPLAY[provider]} (${profile.accountLabel}). ${profile.dataPointsCount.toLocaleString()} data points imported.`,
  });

  return res.status(201).json(presentConnection(row));
});

router.post("/vault/connections/:id/sync", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(aliveConn(userId, p.data.id))
    .limit(1);
  if (!rows.length) return notFound(res);
  const conn = rows[0];
  if (!conn.provider) {
    return badRequest(res, "Connection is not OAuth-backed; cannot sync.");
  }

  let profile;
  try {
    profile = await fetchProviderProfile(
      conn.provider as SupportedProvider,
      reqIdOf(req),
    );
  } catch (err) {
    return res.status(503).json({
      error: `Sync failed: ${(err as Error).message}`,
    });
  }

  const previous = conn.dataPointsCount;
  const [updated] = await db
    .update(vaultConnectionsTable)
    .set({
      dataPointsCount: profile.dataPointsCount,
      accountLabel: profile.accountLabel,
      lastSyncedAt: new Date(),
    })
    .where(
      and(
        eq(vaultConnectionsTable.id, conn.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
    .returning();

  const delta = profile.dataPointsCount - previous;
  await db.insert(vaultActivityTable).values({
    userId,
    connectionId: conn.id,
    platform: conn.platform,
    eventType: "sync",
    message:
      delta === 0
        ? `${PROVIDER_DISPLAY[conn.provider as SupportedProvider]} sync complete. No new data points.`
        : `${PROVIDER_DISPLAY[conn.provider as SupportedProvider]} sync complete. ${delta > 0 ? "+" : ""}${delta.toLocaleString()} data points.`,
  });

  return res.json(presentConnection(updated));
});

export default router;
