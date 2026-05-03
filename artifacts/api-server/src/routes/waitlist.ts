import { Router, type IRouter } from "express";
import { JoinWaitlistBody, JoinWaitlistResponse } from "@workspace/api-zod";
import { db, waitlistTable } from "@workspace/db";
import { sql } from "drizzle-orm";
import { waitlistRateLimit } from "../lib/rate-limits-config";

const router: IRouter = Router();

router.post("/waitlist", waitlistRateLimit, async (req, res) => {
  const parsed = JoinWaitlistBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const email = parsed.data.email.trim().toLowerCase();

  try {
    await db
      .insert(waitlistTable)
      .values({ email })
      .onConflictDoNothing({ target: waitlistTable.email });

    const countResult = await db.execute<{ count: string }>(
      sql`SELECT COUNT(*)::text as count FROM ${waitlistTable}`,
    );
    const total = Number(countResult.rows[0]?.count ?? 0);

    const data = JoinWaitlistResponse.parse({
      success: true,
      position: total,
      message: "You're on the list. We'll be in touch.",
    });
    return res.json(data);
  } catch (err) {
    req.log?.error({ err }, "Failed to join waitlist");
    return res.status(500).json({ error: "Could not join the waitlist. Please try again." });
  }
});

export default router;
