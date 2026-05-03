import { Router, type IRouter } from "express";
import { and, desc, eq, sql } from "drizzle-orm";
import {
  db,
  earningEventsTable,
  payoutMethodsTable,
  payoutsTable,
} from "@workspace/db";
import {
  ConnectPayoutMethodBody,
  RequestPayoutBody,
  ListEarningEventsQueryParams,
} from "@workspace/api-zod";
import { badRequest, notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();

const CURRENCY = "USD";

async function computeWalletTotals(userId: string) {
  const [earned] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${earningEventsTable.amountCents}), 0)::text`,
    })
    .from(earningEventsTable)
    .where(eq(earningEventsTable.userId, userId));

  // Pending and paid payouts both reduce available balance.
  const [paidOrPending] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${payoutsTable.amountCents}), 0)::text`,
    })
    .from(payoutsTable)
    .where(
      and(
        eq(payoutsTable.userId, userId),
        sql`${payoutsTable.status} IN ('pending', 'paid')`,
      ),
    );

  const [pendingOnly] = await db
    .select({
      total: sql<string>`COALESCE(SUM(${payoutsTable.amountCents}), 0)::text`,
    })
    .from(payoutsTable)
    .where(
      and(
        eq(payoutsTable.userId, userId),
        eq(payoutsTable.status, "pending"),
      ),
    );

  const lifetimeEarnedCents = Number(earned?.total ?? 0);
  const reservedCents = Number(paidOrPending?.total ?? 0);
  const pendingPayoutCents = Number(pendingOnly?.total ?? 0);
  const balanceCents = Math.max(0, lifetimeEarnedCents - reservedCents);

  return { lifetimeEarnedCents, balanceCents, pendingPayoutCents };
}

async function getPayoutMethod(userId: string) {
  const rows = await db
    .select()
    .from(payoutMethodsTable)
    .where(eq(payoutMethodsTable.userId, userId))
    .limit(1);
  return rows[0] ?? null;
}

router.get("/wallet", async (_req, res) => {
  const userId = await getDemoUserId();
  const totals = await computeWalletTotals(userId);
  const payoutMethod = await getPayoutMethod(userId);
  return res.json({
    ...totals,
    currency: CURRENCY,
    payoutMethod,
  });
});

router.get("/wallet/events", async (req, res) => {
  const params = ListEarningEventsQueryParams.safeParse(req.query);
  if (!params.success) return badRequest(res, "Invalid query");
  const limit = params.data.limit ?? 50;
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(earningEventsTable)
    .where(eq(earningEventsTable.userId, userId))
    .orderBy(desc(earningEventsTable.createdAt))
    .limit(limit);
  return res.json(rows);
});

router.get("/wallet/payouts", async (_req, res) => {
  const userId = await getDemoUserId();
  const rows = await db
    .select()
    .from(payoutsTable)
    .where(eq(payoutsTable.userId, userId))
    .orderBy(desc(payoutsTable.createdAt));
  return res.json(rows);
});

// Background settlement timers — in production these would be replaced by a
// real Stripe Connect transfer + webhook callback. Tracked so tests can flush.
const PAYOUT_SETTLEMENT_DELAY_MS = 4_000;

async function settlePayout(payoutId: string) {
  await db
    .update(payoutsTable)
    .set({ status: "paid", completedAt: new Date() })
    .where(and(eq(payoutsTable.id, payoutId), eq(payoutsTable.status, "pending")));
}

router.post("/wallet/payouts", async (req, res) => {
  const data = parseOrFail(RequestPayoutBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();

  try {
    // Atomic balance reservation: lock the user's payout-method row, recompute
    // available balance inside the txn, and only then insert the pending payout.
    // This prevents two concurrent withdrawal requests from over-drafting.
    const created = await db.transaction(async (tx) => {
      const lockedMethodRows = await tx.execute(
        sql`SELECT * FROM ${payoutMethodsTable}
            WHERE ${payoutMethodsTable.userId} = ${userId}
            FOR UPDATE`,
      );
      const method = (lockedMethodRows.rows as Array<{
        id: string;
        label: string;
        last4: string | null;
        status: string;
      }>)[0];

      if (!method) {
        throw new PayoutError(
          "No payout method connected. Connect Stripe Connect or a bank account first.",
        );
      }
      if (method.status !== "connected") {
        throw new PayoutError(
          "Payout method is still pending verification. Try again once onboarding completes.",
        );
      }

      const [earnedRow] = await tx
        .select({
          total: sql<string>`COALESCE(SUM(${earningEventsTable.amountCents}), 0)::text`,
        })
        .from(earningEventsTable)
        .where(eq(earningEventsTable.userId, userId));

      const [reservedRow] = await tx
        .select({
          total: sql<string>`COALESCE(SUM(${payoutsTable.amountCents}), 0)::text`,
        })
        .from(payoutsTable)
        .where(
          and(
            eq(payoutsTable.userId, userId),
            sql`${payoutsTable.status} IN ('pending', 'paid')`,
          ),
        );

      const available =
        Number(earnedRow?.total ?? 0) - Number(reservedRow?.total ?? 0);
      if (data.amountCents > available) {
        throw new PayoutError(
          `Insufficient balance. Available: $${(Math.max(0, available) / 100).toFixed(2)}.`,
        );
      }

      const destinationLabel = method.last4
        ? `${method.label} •••• ${method.last4}`
        : method.label;

      // Insert as `pending`. A real Stripe Connect integration would call
      // `stripe.transfers.create({...})` here and only flip to `paid` from the
      // `transfer.paid` webhook. We simulate that webhook with a delayed update.
      const [row] = await tx
        .insert(payoutsTable)
        .values({
          userId,
          payoutMethodId: method.id,
          amountCents: data.amountCents,
          destinationLabel,
          status: "pending",
        })
        .returning();
      return row;
    });

    setTimeout(() => {
      void settlePayout(created.id).catch((err) => {
        console.error("payout settlement failed", err);
      });
    }, PAYOUT_SETTLEMENT_DELAY_MS);

    return res.status(201).json(created);
  } catch (err) {
    if (err instanceof PayoutError) return badRequest(res, err.message);
    throw err;
  }
});

class PayoutError extends Error {}

router.post("/wallet/payout-method", async (req, res) => {
  const data = parseOrFail(ConnectPayoutMethodBody, req.body, res);
  if (!data) return;
  const userId = await getDemoUserId();

  const existing = await getPayoutMethod(userId);
  // Demo onboarding: derive a deterministic provider account id from the
  // user id so re-connects don't churn fake account numbers. A real Stripe
  // Connect integration would call `stripe.accounts.create({type: "express"})`,
  // store the returned `acct_*` id, generate an onboarding link via
  // `stripe.accountLinks.create(...)`, and only flip status to "connected"
  // once the `account.updated` webhook reports `details_submitted=true`.
  const providerAccountId =
    data.type === "stripe"
      ? `acct_${userId.replace(/-/g, "").slice(0, 16)}`
      : null;

  if (existing) {
    const [updated] = await db
      .update(payoutMethodsTable)
      .set({
        type: data.type,
        label: data.label,
        last4: data.last4 ?? null,
        status: "connected",
        providerAccountId,
      })
      .where(eq(payoutMethodsTable.id, existing.id))
      .returning();
    return res.json(updated);
  }

  const [created] = await db
    .insert(payoutMethodsTable)
    .values({
      userId,
      type: data.type,
      label: data.label,
      last4: data.last4 ?? null,
      status: "connected",
      providerAccountId,
    })
    .returning();
  return res.json(created);
});

router.delete("/wallet/payout-method", async (_req, res) => {
  const userId = await getDemoUserId();
  const [row] = await db
    .delete(payoutMethodsTable)
    .where(eq(payoutMethodsTable.userId, userId))
    .returning({ id: payoutMethodsTable.id });
  if (!row) return notFound(res);
  return res.status(204).send();
});

export default router;
