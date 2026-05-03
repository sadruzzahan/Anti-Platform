import { randomUUID } from "node:crypto";
import type { Request, Response, NextFunction } from "express";

const HEADER = "x-request-id";
// RFC 4122 UUID or short opaque token (alphanumeric+dash, 8..128 chars).
// We accept upstream-supplied ids only when they look safe to log.
const SAFE = /^[A-Za-z0-9_-]{8,128}$/;

// `req.id` is already declared on http.IncomingMessage by pino-http as
// `string | number`. We always assign a string.

/**
 * Stamp every request with a stable id. If the upstream proxy/edge sent one
 * we trust + reuse it (after a syntax check); otherwise we mint a new UUID.
 * The id is echoed back via response header so clients can correlate.
 */
export function requestIdMiddleware() {
  return (req: Request, res: Response, next: NextFunction) => {
    const incoming = req.header(HEADER);
    const id = incoming && SAFE.test(incoming) ? incoming : randomUUID();
    req.id = id;
    res.setHeader(HEADER, id);
    next();
  };
}

/** Use as pino-http genReqId so every log line carries reqId. */
export function genReqId(req: Request, res: Response): string {
  const existing = req.id;
  if (typeof existing === "string" && existing.length > 0) return existing;
  const incoming = req.header(HEADER);
  const id = incoming && SAFE.test(incoming) ? incoming : randomUUID();
  req.id = id;
  res.setHeader(HEADER, id);
  return id;
}
