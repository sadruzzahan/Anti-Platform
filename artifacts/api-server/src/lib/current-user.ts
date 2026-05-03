import type { Request, Response, NextFunction } from "express";
import { asc, eq, isNull } from "drizzle-orm";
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

/**
 * Test-only auth fallback.
 *
 * Under NODE_ENV=test, supertest hits the express app directly with no
 * Clerk session attached. To keep the integration suite focused on each
 * router's business logic (rather than re-testing Clerk's own SDK), we
 * fall back to the oldest live user — mirroring the original
 * `getDemoUserId()` helper that this file replaced. Tests that need to
 * exercise the unauthenticated 401 path explicitly set the
 * `x-test-require-clerk: 1` header to disable the fallback.
 */
async function resolveTestFallbackUserId(): Promise<string | null> {
  const rows = await db
    .select({ id: usersTable.id })
    .from(usersTable)
    .where(isNull(usersTable.deletedAt))
    .orderBy(asc(usersTable.createdAt))
    .limit(1);
  return rows[0]?.id ?? null;
}

export async function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const auth = getAuth(req);
    const clerkUserId = auth?.userId;
    if (clerkUserId) {
      req.clerkUserId = clerkUserId;
      req.userId = await ensureUserForClerkId(clerkUserId);
      next();
      return;
    }

    if (
      process.env.NODE_ENV === "test" &&
      req.header("x-test-require-clerk") !== "1"
    ) {
      const fallbackId = await resolveTestFallbackUserId();
      if (fallbackId) {
        req.userId = fallbackId;
        next();
        return;
      }
    }

    res.status(401).json({ error: "Unauthorized" });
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
