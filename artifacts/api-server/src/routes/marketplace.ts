import { Router, type IRouter } from "express";
import { and, asc, eq, isNull, sql } from "drizzle-orm";
import {
  db,
  earningEventsTable,
  marketplaceListingsTable,
  vaultActivityTable,
} from "@workspace/db";
import {
  CreateMarketplaceListingBody,
  UpdateMarketplaceListingBody,
  RecordMarketplaceSaleBody,
} from "@workspace/api-zod";
import { z } from "zod";
import { badRequest, notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });

const aliveListing = (userId: string, id?: string) =>
  id
    ? and(
        eq(marketplaceListingsTable.id, id),
        eq(marketplaceListingsTable.userId, userId),
        isNull(marketplaceListingsTable.deletedAt),
      )
    : and(
        eq(marketplaceListingsTable.userId, userId),
        isNull(marketplaceListingsTable.deletedAt),
      );

router.get("/marketplace/listings", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(marketplaceListingsTable)
    .where(aliveListing(userId))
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
    .where(aliveListing(userId, p.data.id))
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
    .where(aliveListing(userId, p.data.id))
    .returning();
  if (!row) return notFound(res);
  return res.json(row);
});

router.delete("/marketplace/listings/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const userId = await getDemoUserId();
  // Soft-delete: keep historical earnings & sales counts intact while hiding
  // the listing from API surfaces.
  const [row] = await db
    .update(marketplaceListingsTable)
    .set({ deletedAt: new Date(), active: false })
    .where(aliveListing(userId, p.data.id))
    .returning({ id: marketplaceListingsTable.id });
  if (!row) return notFound(res);
  return res.status(204).send();
});

router.post("/marketplace/listings/:id/sales", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const data = parseOrFail(RecordMarketplaceSaleBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();

  const rows = await db
    .select()
    .from(marketplaceListingsTable)
    .where(aliveListing(userId, p.data.id))
    .limit(1);
  const listing = rows[0];
  if (!listing) return notFound(res);
  if (!listing.active) {
    return badRequest(res, "Listing is hidden — flip it live before recording sales.");
  }

  const priceCents = data.priceCents ?? listing.priceCents;

  const event = await db.transaction(async (tx) => {
    const [earning] = await tx
      .insert(earningEventsTable)
      .values({
        userId,
        source: "marketplace",
        sourceId: listing.id,
        payerName: data.buyerName,
        description: `Sold "${listing.category}" data to ${data.buyerName}`,
        amountCents: priceCents,
      })
      .returning();

    await tx
      .update(marketplaceListingsTable)
      .set({
        dataSoldCount: sql`${marketplaceListingsTable.dataSoldCount} + 1`,
        revenueCents: sql`${marketplaceListingsTable.revenueCents} + ${priceCents}`,
      })
      .where(
        and(
          eq(marketplaceListingsTable.id, listing.id),
          eq(marketplaceListingsTable.userId, userId),
        ),
      );

    await tx.insert(vaultActivityTable).values({
      userId,
      platform: "marketplace",
      eventType: "data_sold",
      message: `${data.buyerName} bought "${listing.category}" for $${(priceCents / 100).toFixed(2)}.`,
    });

    return earning;
  });

  return res.status(201).json(event);
});

export default router;
