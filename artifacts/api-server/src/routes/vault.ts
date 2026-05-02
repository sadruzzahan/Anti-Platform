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

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });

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
  const [row] = await db
    .delete(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.id, p.data.id),
        eq(vaultConnectionsTable.userId, userId),
      ),
    )
    .returning({ id: vaultConnectionsTable.id, platform: vaultConnectionsTable.platform });
  if (!row) return notFound(res);
  await db.insert(vaultActivityTable).values({
    userId,
    platform: row.platform,
    eventType: "revoked",
    message: `Removed ${row.platform} connection.`,
  });
  return res.status(204).send();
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

export default router;
