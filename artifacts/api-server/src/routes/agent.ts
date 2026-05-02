import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, agentPreferencesTable } from "@workspace/db";
import { UpdateAgentPreferencesBody } from "@workspace/api-zod";
import { parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();

async function loadOrCreate(userId: string) {
  const rows = await db
    .select()
    .from(agentPreferencesTable)
    .where(eq(agentPreferencesTable.userId, userId))
    .limit(1);
  if (rows.length) return rows[0];
  const [row] = await db
    .insert(agentPreferencesTable)
    .values({ userId })
    .returning();
  return row;
}

router.get("/agent/preferences", async (_req, res) => {
  const userId = await getDemoUserId();
  const row = await loadOrCreate(userId);
  return res.json(row);
});

router.put("/agent/preferences", async (req, res) => {
  const data = parseOrFail(UpdateAgentPreferencesBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  await loadOrCreate(userId);
  const [row] = await db
    .update(agentPreferencesTable)
    .set({ ...data, updatedAt: new Date() })
    .where(eq(agentPreferencesTable.userId, userId))
    .returning();
  return res.json(row);
});

export default router;
