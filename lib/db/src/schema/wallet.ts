import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const payoutMethodsTable = pgTable(
  "payout_methods",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    // "stripe" (Stripe Connect express account), "bank" (ACH), "paypal"
    type: text("type").notNull(),
    label: text("label").notNull(),
    last4: text("last4"),
    // "pending" while onboarding, "connected" once verified
    status: text("status").notNull().default("pending"),
    // External account id (e.g. Stripe Connect acct_xxx). Demo build stores a
    // synthetic id; production would store the real Stripe account id here.
    providerAccountId: text("provider_account_id"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: uniqueIndex("payout_methods_user_idx").on(t.userId),
  }),
);

export const earningEventsTable = pgTable(
  "earning_events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    // "attention" (rule charged) | "marketplace" (data sold)
    source: text("source").notNull(),
    // FK-ish reference to the originating attention rule or marketplace listing.
    sourceId: uuid("source_id"),
    payerName: text("payer_name").notNull(),
    description: text("description").notNull(),
    amountCents: integer("amount_cents").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: index("earning_events_user_idx").on(t.userId, t.createdAt),
  }),
);

export const payoutsTable = pgTable(
  "payouts",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    payoutMethodId: uuid("payout_method_id").references(
      () => payoutMethodsTable.id,
      { onDelete: "set null" },
    ),
    amountCents: integer("amount_cents").notNull(),
    // "pending" -> "paid" | "failed"
    status: text("status").notNull().default("pending"),
    destinationLabel: text("destination_label").notNull(),
    failureReason: text("failure_reason"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("payouts_user_idx").on(t.userId, t.createdAt),
  }),
);

export type PayoutMethod = typeof payoutMethodsTable.$inferSelect;
export type InsertPayoutMethod = typeof payoutMethodsTable.$inferInsert;
export type EarningEvent = typeof earningEventsTable.$inferSelect;
export type InsertEarningEvent = typeof earningEventsTable.$inferInsert;
export type Payout = typeof payoutsTable.$inferSelect;
export type InsertPayout = typeof payoutsTable.$inferInsert;
