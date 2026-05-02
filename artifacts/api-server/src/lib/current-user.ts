import { db, usersTable } from "@workspace/db";

let cachedDemoUserId: string | null = null;

export async function getDemoUserId(): Promise<string> {
  if (cachedDemoUserId) return cachedDemoUserId;
  const rows = await db.select({ id: usersTable.id }).from(usersTable).limit(1);
  if (rows.length === 0) {
    throw new Error(
      "No users in database. Run the seed script: pnpm --filter @workspace/db run seed",
    );
  }
  cachedDemoUserId = rows[0].id;
  return cachedDemoUserId;
}
