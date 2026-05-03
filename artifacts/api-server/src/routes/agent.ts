import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import {
  db,
  agentPreferencesTable,
  encrypt,
  decrypt,
  type AgentPreferencesRow,
} from "@workspace/db";
import { UpdateAgentPreferencesBody } from "@workspace/api-zod";
import { notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();

function decryptArray(payload: string | null): string[] {
  if (!payload) return [];
  const parsed = JSON.parse(decrypt(payload));
  if (!Array.isArray(parsed)) {
    throw new Error("agent preferences ciphertext did not decode to an array");
  }
  return parsed.map(String);
}

function present(row: AgentPreferencesRow) {
  const { goalsEncrypted, valuesEncrypted, filtersEncrypted, ...rest } = row;
  return {
    ...rest,
    goals: decryptArray(goalsEncrypted),
    values: decryptArray(valuesEncrypted),
    filters: decryptArray(filtersEncrypted),
  };
}

function encryptArrays(data: {
  goals?: string[];
  values?: string[];
  filters?: string[];
}) {
  return {
    goalsEncrypted: encrypt(JSON.stringify(data.goals ?? [])),
    valuesEncrypted: encrypt(JSON.stringify(data.values ?? [])),
    filtersEncrypted: encrypt(JSON.stringify(data.filters ?? [])),
  };
}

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
  return res.json(present(row));
});

router.post("/agent/preferences", async (req, res) => {
  const data = parseOrFail(UpdateAgentPreferencesBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const existing = await loadCurrent(userId);
  if (existing) {
    return res
      .status(409)
      .json({ error: "Agent preferences already exist. Use PUT to update." });
  }
  const { goals, values, filters, ...scalar } = data;
  const [row] = await db
    .insert(agentPreferencesTable)
    .values({
      userId,
      ...scalar,
      ...encryptArrays({ goals, values, filters }),
    })
    .returning();
  return res.status(201).json(present(row));
});

router.put("/agent/preferences", async (req, res) => {
  const data = parseOrFail(UpdateAgentPreferencesBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const existing = await loadCurrent(userId);
  const { goals, values, filters, ...scalar } = data;
  if (!existing) {
    const [row] = await db
      .insert(agentPreferencesTable)
      .values({
        userId,
        ...scalar,
        ...encryptArrays({ goals, values, filters }),
      })
      .returning();
    return res.json(present(row));
  }
  // Merge: PUT fields are partial — keep existing arrays for any field omitted.
  const current = present(existing);
  const merged = encryptArrays({
    goals: goals ?? current.goals,
    values: values ?? current.values,
    filters: filters ?? current.filters,
  });
  const [row] = await db
    .update(agentPreferencesTable)
    .set({ ...scalar, ...merged, updatedAt: new Date() })
    .where(eq(agentPreferencesTable.userId, userId))
    .returning();
  return res.json(present(row));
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
