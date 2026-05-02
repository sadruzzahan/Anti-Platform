import { Router, type IRouter } from "express";
import { and, asc, eq, gte, sql } from "drizzle-orm";
import {
  db,
  attentionEarningsTable,
  attentionRulesTable,
} from "@workspace/db";
import {
  CreateAttentionRuleBody,
  UpdateAttentionRuleBody,
  GetAttentionEarningsQueryParams,
} from "@workspace/api-zod";
import { z } from "zod";
import { badRequest, notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });

router.get("/attention/rules", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(attentionRulesTable)
    .where(eq(attentionRulesTable.userId, userId))
    .orderBy(asc(attentionRulesTable.createdAt));
  return res.json(rows);
});

router.get("/attention/rules/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(attentionRulesTable)
    .where(
      and(
        eq(attentionRulesTable.id, p.data.id),
        eq(attentionRulesTable.userId, userId),
      ),
    )
    .limit(1);
  if (!rows.length) return notFound(res);
  return res.json(rows[0]);
});

router.post("/attention/rules", async (req, res) => {
  const data = parseOrFail(CreateAttentionRuleBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .insert(attentionRulesTable)
    .values({
      userId,
      name: data.name,
      context: data.context,
      action: data.action,
      priceCents: data.priceCents ?? 0,
      active: data.active ?? true,
    })
    .returning();
  return res.status(201).json(row);
});

router.patch("/attention/rules/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const data = parseOrFail(UpdateAttentionRuleBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .update(attentionRulesTable)
    .set(data)
    .where(
      and(
        eq(attentionRulesTable.id, p.data.id),
        eq(attentionRulesTable.userId, userId),
      ),
    )
    .returning();
  if (!row) return notFound(res);
  return res.json(row);
});

router.delete("/attention/rules/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const [row] = await db
    .delete(attentionRulesTable)
    .where(
      and(
        eq(attentionRulesTable.id, p.data.id),
        eq(attentionRulesTable.userId, userId),
      ),
    )
    .returning({ id: attentionRulesTable.id });
  if (!row) return notFound(res);
  return res.status(204).send();
});

router.get("/attention/earnings", async (req, res) => {
  const params = GetAttentionEarningsQueryParams.safeParse(req.query);
  if (!params.success) return badRequest(res, "Invalid query");
  const days = params.data.days ?? 30;
  const userId = await getDemoUserId();

  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  since.setUTCDate(since.getUTCDate() - (days - 1));
  const sinceDate = since.toISOString().slice(0, 10);

  const rows = await db
    .select({
      day: attentionEarningsTable.day,
      amountCents: attentionEarningsTable.amountCents,
    })
    .from(attentionEarningsTable)
    .where(
      and(
        eq(attentionEarningsTable.userId, userId),
        gte(attentionEarningsTable.day, sinceDate),
      ),
    )
    .orderBy(asc(attentionEarningsTable.day));

  const byDay = new Map<string, number>();
  for (const r of rows) {
    const key = typeof r.day === "string" ? r.day : String(r.day);
    byDay.set(key, (byDay.get(key) ?? 0) + r.amountCents);
  }

  const points: { date: string; amountCents: number }[] = [];
  let total = 0;
  for (let i = 0; i < days; i++) {
    const d = new Date(since);
    d.setUTCDate(since.getUTCDate() + i);
    const key = d.toISOString().slice(0, 10);
    const amount = byDay.get(key) ?? 0;
    total += amount;
    points.push({ date: key, amountCents: amount });
  }

  // Lifetime total across all time (for the headline figure).
  const totalRow = await db
    .select({
      total: sql<string>`COALESCE(SUM(${attentionEarningsTable.amountCents}), 0)::text`,
    })
    .from(attentionEarningsTable)
    .where(eq(attentionEarningsTable.userId, userId));
  const lifetimeTotal = Number(totalRow[0]?.total ?? 0);

  return res.json({
    totalCents: lifetimeTotal || total,
    currency: "USD",
    points,
  });
});

export default router;
