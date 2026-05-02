import {
  pgTable,
  uuid,
  text,
  jsonb,
  timestamp,
  uniqueIndex,
} from "drizzle-orm/pg-core";
import { usersTable } from "./users";

export const agentPreferencesTable = pgTable(
  "agent_preferences",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => usersTable.id, { onDelete: "cascade" }),
    goals: jsonb("goals").$type<string[]>().notNull().default([]),
    values: jsonb("values").$type<string[]>().notNull().default([]),
    filters: jsonb("filters").$type<string[]>().notNull().default([]),
    tone: text("tone").notNull().default("direct"),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => ({
    userIdx: uniqueIndex("agent_preferences_user_idx").on(t.userId),
  }),
);

export type AgentPreferences = typeof agentPreferencesTable.$inferSelect;
export type InsertAgentPreferences = typeof agentPreferencesTable.$inferInsert;
