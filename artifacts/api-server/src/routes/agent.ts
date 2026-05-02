import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, agentPreferencesTable } from "@workspace/db";
import { UpdateAgentPreferencesBody } from "@workspace/api-zod";
import { notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();

async function loadCurrent(userId: string) {
  const rows = await db
    .select()
    .from(agentPreferencesTable)
    .where(eq(agentPreferencesTable.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

router.get("/agent/preferences", async (_req, res) => {
  const userId = await getDemoUserId();
  const row = await loadCurrent(userId);
  if (!row) return notFound(res, "Agent preferences not initialized.");
  return res.json(row);
});

router.post("/agent/preferences", async (req, res) => {
  const data = parseOrFail(UpdateAgentPreferencesBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const existing = await loadCurrent(userId);
  if (existing) {
    return res.status(409).json({ error: "Agent preferences already exist. Use PUT to update." });
  }
  const [row] = await db
    .insert(agentPreferencesTable)
    .values({ userId, ...data })
    .returning();
  return res.status(201).json(row);
});

router.put("/agent/preferences", async (req, res) => {
  const data = parseOrFail(UpdateAgentPreferencesBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const existing = await loadCurrent(userId);
  if (!existing) {
    const [row] = await db
      .insert(agentPreferencesTable)
      .values({ userId, ...data })
      .returning();
    return res.json(row);
  }
  const [row] = await db
    .update(agentPreferencesTable)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(agentPreferencesTable.userId, userId))
    .returning();
  return res.json(row);
});

router.delete("/agent/preferences", async (_req, res) => {
  const userId = await getDemoUserId();
  const [row] = await db
    .delete(agentPreferencesTable)
    .where(eq(agentPreferencesTable.userId, userId))
    .returning({ id: agentPreferencesTable.id });
  if (!row) return notFound(res, "Agent preferences not initialized.");
  return res.status(204).send();
});

export default router;
