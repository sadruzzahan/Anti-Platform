import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  index,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";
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
    // Encrypted external account id (AES-256-GCM, see lib/db/src/encryption.ts).
    // Never store the plaintext — readers must decrypt via decrypt().
    externalAccountIdEncrypted: text("external_account_id_encrypted"),
    // HMAC-SHA256 blind index of the plaintext, used for equality lookups
    // (e.g. upsert by provider + external account). Leaks nothing without the
    // master key while still allowing index-backed WHERE clauses.
    externalAccountIdHash: text("external_account_id_hash"),
    lastSyncedAt: timestamp("last_synced_at", { withTimezone: true }),
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    userAliveIdx: index("vault_connections_user_alive_idx")
      .on(t.userId, t.connectedAt)
      .where(sql`${t.deletedAt} IS NULL`),
    // Race-safe identity for OAuth-backed connections: at most one live
    // (non-tombstoned) row per (user, provider, upstream-account). Backs the
    // ON CONFLICT clause in /vault/integrations/:provider/connect so two
    // concurrent connect requests can never create duplicate connections.
    providerIdentityIdx: uniqueIndex("vault_connections_provider_identity_idx")
      .on(t.userId, t.provider, t.externalAccountIdHash)
      .where(
        sql`${t.deletedAt} IS NULL AND ${t.externalAccountIdHash} IS NOT NULL`,
      ),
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
    deletedAt: timestamp("deleted_at", { withTimezone: true }),
  },
  (t) => ({
    // Composite (user, time) covers the dominant query pattern (latest events
    // per user). Partial-on-alive keeps the working set small.
    userCreatedIdx: index("vault_activity_user_created_idx")
      .on(t.userId, t.createdAt)
      .where(sql`${t.deletedAt} IS NULL`),
  }),
);

export type VaultConnection = typeof vaultConnectionsTable.$inferSelect;
export type InsertVaultConnection = typeof vaultConnectionsTable.$inferInsert;
export type VaultActivity = typeof vaultActivityTable.$inferSelect;
export type InsertVaultActivity = typeof vaultActivityTable.$inferInsert;
