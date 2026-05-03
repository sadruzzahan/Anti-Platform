import { Router, type IRouter } from "express";
import { and, desc, eq } from "drizzle-orm";
import {
  db,
  vaultActivityTable,
  vaultConnectionsTable,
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

router.get("/vault/connections", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(eq(vaultConnectionsTable.userId, userId))
    .orderBy(desc(vaultConnectionsTable.connectedAt));
  return res.json(rows);
});

router.get("/vault/connections/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.id, p.data.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
    .limit(1);
  if (!rows.length) return notFound(res);
  return res.json(rows[0]);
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
  return res.status(201).json(row);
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
    .where(
      and(
        eq(vaultConnectionsTable.id, p.data.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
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
  return res.json(row);
});

router.delete("/vault/connections/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const existing = await db
    .select()
    .from(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.id, p.data.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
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

  await db
    .delete(vaultConnectionsTable)
    .where(eq(vaultConnectionsTable.id, conn.id));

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
    .where(eq(vaultActivityTable.userId, userId))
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

  // Upsert: if a connection for this provider+externalAccountId already exists,
  // update it instead of creating a duplicate.
  const existing = await db
    .select()
    .from(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.userId, userId),
        eq(vaultConnectionsTable.provider, provider),
        eq(vaultConnectionsTable.externalAccountId, profile.externalAccountId),
      ),
    )
    .limit(1);

  let row;
  if (existing.length) {
    [row] = await db
      .update(vaultConnectionsTable)
      .set({
        accountLabel: profile.accountLabel,
        status: "connected",
        dataPointsCount: profile.dataPointsCount,
        lastSyncedAt: new Date(),
      })
      .where(eq(vaultConnectionsTable.id, existing[0].id))
      .returning();
  } else {
    [row] = await db
      .insert(vaultConnectionsTable)
      .values({
        userId,
        platform,
        accountLabel: profile.accountLabel,
        status: "connected",
        dataPointsCount: profile.dataPointsCount,
        provider,
        externalAccountId: profile.externalAccountId,
        lastSyncedAt: new Date(),
      })
      .returning();
  }

  await db.insert(vaultActivityTable).values({
    userId,
    connectionId: row.id,
    platform,
    eventType: "connected",
    message: `Connected ${PROVIDER_DISPLAY[provider]} (${profile.accountLabel}). ${profile.dataPointsCount.toLocaleString()} data points imported.`,
  });

  return res.status(201).json(row);
});

router.post("/vault/connections/:id/sync", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.id, p.data.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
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
    .where(eq(vaultConnectionsTable.id, conn.id))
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

  return res.json(updated);
});

export default router;
