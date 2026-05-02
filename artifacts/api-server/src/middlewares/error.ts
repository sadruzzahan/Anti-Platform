import type { ErrorRequestHandler } from "express";
import { HttpError } from "../lib/current-user";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  req.log?.error({ err }, "Unhandled error in request");
  const message =
    err instanceof Error && err.message
      ? err.message
      : "Internal server error.";
  return res.status(500).json({ error: message });
};
