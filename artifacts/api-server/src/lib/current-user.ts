import { and, asc, isNull } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";

/**
 * Resolve the current demo user. There is no authentication in this build, so
 * we treat the oldest live user row as "the current user". Soft-deleted rows
 * are excluded so a tombstoned user never re-appears as the active one.
 *
 * The result is intentionally NOT cached: a CRUD call to /users/:id DELETE
 * could remove the previously-resolved user, and stale caching would cause
 * downstream FK violations on every user-scoped insert.
 */
export async function getDemoUserId(): Promise<string> {
  const rows = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(isNull(usersTable.deletedAt))
    .orderBy(asc(usersTable.createdAt))
    .limit(1);
  if (rows.length === 0) {
    throw new HttpError(
      503,
      "No users in database. Run the seed script: pnpm --filter @workspace/db run seed",
    );
  }
  return rows[0].id;
}

export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}
