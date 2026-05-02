import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, usersTable } from "@workspace/db";
import { CreateUserBody, UpdateUserBody } from "@workspace/api-zod";
import { z } from "zod";
import { badRequest, notFound, parseOrFail } from "../lib/respond";
import { getDemoUserId } from "../lib/current-user";

const router: IRouter = Router();
const idParam = z.object({ id: z.string().uuid() });

router.get("/me", async (_req, res) => {
  const id = await getDemoUserId();
  const rows = await db.select().from(usersTable).where(eq(usersTable.id, id)).limit(1);
  if (!rows.length) return notFound(res, "Demo user missing");
  return res.json(rows[0]);
});

router.get("/users", async (_req, res) => {
  const rows = await db.select().from(usersTable).orderBy(usersTable.createdAt);
  return res.json(rows);
});

router.post("/users", async (req, res) => {
  const data = parseOrFail(CreateUserBody, req.body, res);
  if (!data) return;
  try {
    const [row] = await db.insert(usersTable).values(data).returning();
    return res.status(201).json(row);
  } catch (err) {
    req.log?.error({ err }, "Failed to create user");
    return badRequest(res, "Could not create user (email may already exist).");
  }
});

router.get("/users/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const rows = await db.select().from(usersTable).where(eq(usersTable.id, p.data.id)).limit(1);
  if (!rows.length) return notFound(res);
  return res.json(rows[0]);
});

router.patch("/users/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const data = parseOrFail(UpdateUserBody, req.body, res);
  if (!data) return;
  const [row] = await db
    .update(usersTable)
    .set(data)
    .where(eq(usersTable.id, p.data.id))
    .returning();
  if (!row) return notFound(res);
  return res.json(row);
});

router.delete("/users/:id", async (req, res) => {
  const p = idParam.safeParse(req.params);
  if (!p.success) return notFound(res);
  const [row] = await db
    .delete(usersTable)
    .where(eq(usersTable.id, p.data.id))
    .returning({ id: usersTable.id });
  if (!row) return notFound(res);
  return res.status(204).send();
});

export default router;
