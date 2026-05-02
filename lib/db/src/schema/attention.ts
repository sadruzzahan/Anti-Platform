import {
  pgTable,
  uuid,
  text,
  integer,
  boolean,
  timestamp,
  date,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const attentionRulesTable = pgTable(
  "attention_rules",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    context: text("context").notNull(),
    action: text("action").notNull(),
    priceCents: integer("price_cents").notNull().default(0),
    active: boolean("active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: index("attention_rules_user_idx").on(t.userId),
  }),
);

export const attentionEarningsTable = pgTable(
  "attention_earnings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    day: date("day").notNull(),
    amountCents: integer("amount_cents").notNull().default(0),
  },
  (t) => ({
    userDayIdx: index("attention_earnings_user_day_idx").on(t.userId, t.day),
  }),
);

export type AttentionRule = typeof attentionRulesTable.$inferSelect;
export type InsertAttentionRule = typeof attentionRulesTable.$inferInsert;
export type AttentionEarning = typeof attentionEarningsTable.$inferSelect;
export type InsertAttentionEarning = typeof attentionEarningsTable.$inferInsert;
