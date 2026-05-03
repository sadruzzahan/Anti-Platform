import type { Request, Response, NextFunction } from "express";
import { eq } from "drizzle-orm";
import { getAuth, clerkClient } from "@clerk/express";
import { db, usersTable } from "@workspace/db";


export class HttpError extends Error {
  readonly status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      userId?: string;
      clerkUserId?: string;
    }
  }
}

/**
 * Resolve (and lazily provision) the local user record for the currently
 * authenticated Clerk user.
 *
 * On first request from a new Clerk user we create a matching row in
 * `usersTable`, copying over their primary email + display name so that all
 * user-scoped tables (vault, attention, marketplace, etc.) have a stable
 * internal user id to FK into.
 */
async function ensureUserForClerkId(clerkUserId: string): Promise<string> {
  const existing = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(eq(usersTable.clerkUserId, clerkUserId))
    .limit(1);
  if (existing.length) return existing[0].id;

  const clerkUser = await clerkClient.users.getUser(clerkUserId);
  const email =
    clerkUser.primaryEmailAddress?.emailAddress ??
    clerkUser.emailAddresses[0]?.emailAddress ??
    `${clerkUserId}@users.anti-platform.local`;
  const displayName =
    [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ").trim() ||
    clerkUser.username ||
    email.split("@")[0];

  // Upsert by clerk_user_id so that two parallel first-requests from the same
  // user can't both create rows. ON CONFLICT (clerk_user_id) returns the
  // existing row's id either way.
  const [row] = await db
    .insert(usersTable)
    .values({ clerkUserId, email, displayName })
    .onConflictDoUpdate({
      target: usersTable.clerkUserId,
      set: { clerkUserId },
    })
    .returning({ id: usersTable.id });
  return row.id;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const auth = getAuth(req);
    const clerkUserId = auth?.userId;
    if (!clerkUserId) {
      res.status(401).json({ error: "Unauthorized" });
      return;
    }
    req.clerkUserId = clerkUserId;
    req.userId = await ensureUserForClerkId(clerkUserId);
    next();
  } catch (err) {
    next(err);
  }
}

export function getUserId(req: Request): string {
  if (!req.userId) {
    throw new HttpError(401, "Unauthorized");
  }
  return req.userId;
}
