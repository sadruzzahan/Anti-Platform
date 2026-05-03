import {
  pgTable,
  uuid,
  text,
  integer,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

// goals/values/filters are user-authored, sensitive personal data (life
// goals, values, content filters). Stored as AES-256-GCM ciphertext of the
// JSON-encoded array; the API decrypts on read and encrypts on write.
export const agentPreferencesTable = pgTable(
  "agent_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    goalsEncrypted: text("goals_encrypted"),
    valuesEncrypted: text("values_encrypted"),
    filtersEncrypted: text("filters_encrypted"),
    tone: text("tone").notNull().default("direct"),
    hourlyRateCents: integer("hourly_rate_cents").notNull().default(0),
    minimumEngagementMinutes: integer("minimum_engagement_minutes")
      .notNull()
      .default(0),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: uniqueIndex("agent_preferences_user_idx").on(t.userId),
  }),
);

export type AgentPreferencesRow = typeof agentPreferencesTable.$inferSelect;
export type InsertAgentPreferencesRow =
  typeof agentPreferencesTable.$inferInsert;
