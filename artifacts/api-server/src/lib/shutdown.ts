import type { Server } from "node:http";
import { pool } from "@workspace/db";
import { logger } from "./logger";
import { flushSentry } from "./sentry";
import { stopRateLimitSweeper } from "./rate-limit";

const SHUTDOWN_TIMEOUT_MS = 10_000;

let shuttingDown = false;

/**
 * Returns a middleware that:
 *  - Rejects new requests with 503 once shutdown has begun.
 *  - Adds `Connection: close` so keep-alive clients drop the socket.
 *
 * This MUST be installed at the top of the middleware chain.
 */
export function shutdownGuardMiddleware() {
  return (
    _req: import("express").Request,
    res: import("express").Response,
    next: import("express").NextFunction,
  ) => {
    if (shuttingDown) {
      res.setHeader("Connection", "close");
      res
        .status(503)
        .json({ error: "Server is shutting down. Retry shortly." });
      return;
    }
    next();
  };
}

/**
 * Wire SIGTERM/SIGINT to a graceful shutdown:
 *  1. Flip the `shuttingDown` flag (new requests get 503).
 *  2. http.Server.close() — stop accepting new connections, wait for in-flight.
 *  3. Stop the rate limit sweeper.
 *  4. Drain the pg pool.
 *  5. Flush Sentry.
 *  6. exit(0). If anything stalls past SHUTDOWN_TIMEOUT_MS, force exit(1).
 *
 * Also traps uncaughtException / unhandledRejection: log, capture, exit(1).
 */
export function installShutdown(server: Server) {
  let started = false;

  const shutdown = async (signal: string, code = 0) => {
    if (started) return;
    started = true;
    shuttingDown = true;
    logger.info({ signal }, "graceful shutdown starting");

    const timer = setTimeout(() => {
      logger.error("graceful shutdown timed out — forcing exit");
      process.exit(1);
    }, SHUTDOWN_TIMEOUT_MS);
    timer.unref?.();

    try {
      await new Promise<void>((resolve) => {
        server.close((err) => {
          if (err) logger.warn({ err }, "http server close emitted error");
          resolve();
        });
      });

      stopRateLimitSweeper();

      try {
        await pool.end();
      } catch (err) {
        logger.warn({ err }, "pg pool drain failed");
      }

      await flushSentry();

      logger.info("graceful shutdown complete");
      clearTimeout(timer);
      process.exit(code);
    } catch (err) {
      logger.error({ err }, "graceful shutdown failed");
      clearTimeout(timer);
      process.exit(1);
    }
  };

  process.once("SIGTERM", () => void shutdown("SIGTERM", 0));
  process.once("SIGINT", () => void shutdown("SIGINT", 0));

  process.on("uncaughtException", (err) => {
    logger.fatal({ err }, "uncaughtException");
    void shutdown("uncaughtException", 1);
  });

  process.on("unhandledRejection", (reason) => {
    logger.fatal({ reason }, "unhandledRejection");
    void shutdown("unhandledRejection", 1);
  });
}
