import {
  pgTable,
  uuid,
  text,
  timestamp,
  uniqueIndex,
  index,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const usersTable = pgTable(
  "users",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    email: text("email").notNull(),
    displayName: text("display_name").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    // Unique only among live rows so soft-deleted accounts don't lock the email.
    emailIdx: uniqueIndex("users_email_live_idx")
      .on(t.email)
      .where(sql`${t.deletedAt} IS NULL`),
    aliveIdx: index("users_alive_idx")
      .on(t.createdAt)
      .where(sql`${t.deletedAt} IS NULL`),
  }),
);

export type User = typeof usersTable.$inferSelect;
export type InsertUser = typeof usersTable.$inferInsert;
