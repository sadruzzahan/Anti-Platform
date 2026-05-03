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
    clerkUserId: text("clerk_user_id"),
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
    // Clerk id is also unique among live rows; nulls allowed during user
    // creation race / pre-Clerk imports.
    clerkUserIdIdx: uniqueIndex("users_clerk_user_id_live_idx")
      .on(t.clerkUserId)
      .where(sql`${t.deletedAt} IS NULL AND ${t.clerkUserId} IS NOT NULL`),
  }),
);

export type User = typeof usersTable.$inferSelect;
export type InsertUser = typeof usersTable.$inferInsert;
