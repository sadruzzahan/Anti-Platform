import { sql } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

// Tables we wipe between test files. Order matters only for performance —
// TRUNCATE ... CASCADE handles FK chains.
const USER_DATA_TABLES = [
  "earning_events",
  "payouts",
  "payout_methods",
  "attention_earnings",
  "attention_rules",
  "marketplace_listings",
  "vault_activity",
  "vault_connections",
  "agent_preferences",
  "waitlist",
  "users",
  "api_rate_limits",
];

/**
 * Wipe every user-scoped table. Safe to call from beforeEach. Uses
 * TRUNCATE ... RESTART IDENTITY CASCADE so cascaded children are cleared
 * in one round-trip.
 */
export async function resetDb(): Promise<void> {
  const list = USER_DATA_TABLES.map((t) => `"${t}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`));
}

export interface SeededUser {
  id: string;
  email: string;
  displayName: string;
}

/**
 * Create the canonical demo user the routes resolve via getDemoUserId().
 * Returns the inserted row so tests can pin user-scoped assertions.
 */
export async function seedDemoUser(
  overrides: Partial<{ email: string; displayName: string }> = {},
): Promise<SeededUser> {
  const [row] = await db
    .insert(usersTable)
    .values({
      email: overrides.email ?? "test@anti-platform.test",
      displayName: overrides.displayName ?? "Test User",
    })
    .returning();
  return {
    id: row.id,
    email: row.email,
    displayName: row.displayName,
  };
}
