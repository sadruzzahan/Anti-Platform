import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const vaultConnectionsTable = pgTable(
  "vault_connections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    platform: text("platform").notNull(),
    accountLabel: text("account_label").notNull(),
    status: text("status").notNull().default("connected"),
    dataPointsCount: integer("data_points_count").notNull().default(0),
    connectedAt: timestamp("connected_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    provider: text("provider"),
    externalAccountId: text("external_account_id"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
  },
  (t) => ({
    userIdx: index("vault_connections_user_idx").on(t.userId),
  }),
);

export const vaultActivityTable = pgTable(
  "vault_activity",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    connectionId: uuid("connection_id").references(
      () => vaultConnectionsTable.id,
      { onDelete: "set null" },
    ),
    platform: text("platform").notNull(),
    eventType: text("event_type").notNull(),
    message: text("message").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: index("vault_activity_user_idx").on(t.userId),
    createdIdx: index("vault_activity_created_idx").on(t.createdAt),
  }),
);

export type VaultConnection = typeof vaultConnectionsTable.$inferSelect;
export type InsertVaultConnection = typeof vaultConnectionsTable.$inferInsert;
export type VaultActivity = typeof vaultActivityTable.$inferSelect;
export type InsertVaultActivity = typeof vaultActivityTable.$inferInsert;
