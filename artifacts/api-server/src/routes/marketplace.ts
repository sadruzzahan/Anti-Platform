import { Router, type IRouter } from "express";
import { and, asc, eq } from "drizzle-orm";
import { db, marketplaceListingsTable } from "@workspace/db";
import {
  CreateMarketplaceListingBody,
  UpdateMarketplaceListingBody,
} from "@workspace/api-zod";
import { z } from "zod";
import { notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });

router.get("/marketplace/listings", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(marketplaceListingsTable)
    .where(eq(marketplaceListingsTable.userId, userId))
    .orderBy(asc(marketplaceListingsTable.createdAt));
  return res.json(rows);
});

router.get("/marketplace/listings/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(marketplaceListingsTable)
    .where(
      and(
        eq(marketplaceListingsTable.id, p.data.id),
        eq(marketplaceListingsTable.userId, userId),
      ),
    )
    .limit(1);
  if (!rows.length) return notFound(res);
  return res.json(rows[0]);
});

router.post("/marketplace/listings", async (req, res) => {
  const data = parseOrFail(CreateMarketplaceListingBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .insert(marketplaceListingsTable)
    .values({
      userId,
      category: data.category,
      terms: data.terms,
      priceCents: data.priceCents,
      active: data.active ?? true,
    })
    .returning();
  return res.status(201).json(row);
});

router.patch("/marketplace/listings/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const data = parseOrFail(UpdateMarketplaceListingBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();
  const [row] = await db
    .update(marketplaceListingsTable)
    .set(data)
    .where(
      and(
        eq(marketplaceListingsTable.id, p.data.id),
        eq(marketplaceListingsTable.userId, userId),
      ),
    )
    .returning();
  if (!row) return notFound(res);
  return res.json(row);
});

router.delete("/marketplace/listings/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  const [row] = await db
    .delete(marketplaceListingsTable)
    .where(
      and(
        eq(marketplaceListingsTable.id, p.data.id),
        eq(marketplaceListingsTable.userId, userId),
      ),
    )
    .returning({ id: marketplaceListingsTable.id });
  if (!row) return notFound(res);
  return res.status(204).send();
});

export default router;
