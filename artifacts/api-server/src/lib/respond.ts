import type { Response } from "express";
import { ZodError, type ZodSchema } from "zod";

export function badRequest(res: Response, error: string) {
  return res.status(400).json({ error });
}

export function notFound(res: Response, error = "Not found") {
  return res.status(404).json({ error });
}

export function fromZod(res: Response, err: ZodError) {
  const issue = err.issues[0];
  const path = issue.path.length ? `${issue.path.join(".")}: ` : "";
  return badRequest(res, `${path}${issue.message}`);
}

export function parseOrFail<T>(schema: ZodSchema<T>, body: unknown, res: Response): T | null {
  const result = schema.safeParse(body);
  if (!result.success) {
    fromZod(res, result.error);
    return null;
  }
  return result.data;
}
