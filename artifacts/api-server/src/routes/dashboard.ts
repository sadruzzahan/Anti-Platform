import { Router, type IRouter } from "express";
import { and, eq, isNull, sql } from "drizzle-orm";
import {
  db,
  attentionEarningsTable,
  attentionRulesTable,
  marketplaceListingsTable,
  vaultConnectionsTable,
} from "@workspace/db";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();

router.get("/dashboard/summary", async (_req, res) => {
  const userId = await getDemoUserId();

  const [vaultAgg] = await db
    .select({
      connectionsCount: sql<string>`COUNT(*)::text`,
      dataPointsCount: sql<string>`COALESCE(SUM(${vaultConnectionsTable.dataPointsCount}), 0)::text`,
    })
    .from(vaultConnectionsTable)
    .where(
      and(
        eq(vaultConnectionsTable.userId, userId),
        isNull(vaultConnectionsTable.deletedAt),
      ),
    );

  const [activeRules] = await db
    .select({ c: sql<string>`COUNT(*)::text` })
    .from(attentionRulesTable)
    .where(
      and(
        eq(attentionRulesTable.userId, userId),
        eq(attentionRulesTable.active, true),
      ),
    );

  const [earnings] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${attentionEarningsTable.amountCents}), 0)::text`,
    })
    .from(attentionEarningsTable)
    .where(eq(attentionEarningsTable.userId, userId));

  const [marketAgg] = await db
    .select({
      activeListings: sql<string>`COUNT(*) FILTER (WHERE ${marketplaceListingsTable.active})::text`,
      dataSold: sql<string>`COALESCE(SUM(${marketplaceListingsTable.dataSoldCount}), 0)::text`,
      revenue: sql<string>`COALESCE(SUM(${marketplaceListingsTable.revenueCents}), 0)::text`,
    })
    .from(marketplaceListingsTable)
    .where(
      and(
        eq(marketplaceListingsTable.userId, userId),
        isNull(marketplaceListingsTable.deletedAt),
      ),
    );

  return res.json({
    vault: {
      connectionsCount: Number(vaultAgg?.connectionsCount ?? 0),
      dataPointsCount: Number(vaultAgg?.dataPointsCount ?? 0),
    },
    attention: {
      activeRulesCount: Number(activeRules?.c ?? 0),
      earningsToDateCents: Number(earnings?.total ?? 0),
    },
    marketplace: {
      activeListingsCount: Number(marketAgg?.activeListings ?? 0),
      dataSoldCount: Number(marketAgg?.dataSold ?? 0),
      revenueToDateCents: Number(marketAgg?.revenue ?? 0),
    },
    currency: "USD",
  });
});

export default router;
