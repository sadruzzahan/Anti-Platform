import type { ErrorRequestHandler } from "express";
import { HttpError } from "../lib/current-user";
import { captureError } from "../lib/sentry";

export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (res.headersSent) return;

  if (err instanceof HttpError) {
    return res.status(err.status).json({ error: err.message });
  }

  const reqId = req.id;
  req.log?.error({ err, reqId }, "Unhandled error in request");

  // Send to Sentry with request context (if Sentry is configured).
  // userId is attached to Sentry's user.id field when known so on-call can
  // pivot from an event to the affected principal without leaking PII.
  captureError(err, {
    userId: req.userId,
    requestId: typeof reqId === "string" ? reqId : undefined,
    method: req.method,
    path: req.path,
  });

  // In production, do NOT echo internal error details — they often leak
  // implementation specifics (file paths, library names, query fragments).
  const isProd = process.env.NODE_ENV === "production";
  const message =
    !isProd && err instanceof Error && err.message
      ? err.message
      : "Internal server error.";
  return res.status(500).json({ error: message, requestId: reqId });
};
