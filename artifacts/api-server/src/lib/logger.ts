import pino, { type DestinationStream } from "pino";
import { Writable } from "node:stream";
import { getRelease } from "./release";

const isProduction = process.env.NODE_ENV === "production";

/**
 * HTTPS log shipper.
 *
 * Buffers JSON log lines and POSTs them to LOG_DESTINATION_URL with a
 * bearer token. Designed to be dependency-free (no pino-* transport
 * worker module to install) and resilient: ship failures are logged
 * to stderr but never throw, so a flaky log endpoint can't take down
 * the API.
 *
 * Trade-off: the writer batches up to 50 lines or 2 s, whichever
 * comes first. Lines are NOT durable — a hard process kill can lose
 * up to 2 s of buffered logs. That's an acceptable loss for the
 * structured JSON log channel; the platform's stdout capture is the
 * durable backstop.
 *
 * Returns null when LOG_DESTINATION_URL isn't configured so the
 * logger falls back to stdout-only.
 */
function makeShipperStream(): Writable | null {
  const url: string | undefined = process.env.LOG_DESTINATION_URL;
  const token: string | undefined = process.env.LOG_DESTINATION_TOKEN;
  if (!url || !token) return null;
  const destUrl: string = url;
  const bearer: string = token;

  const FLUSH_BYTES = 32 * 1024;
  const FLUSH_MS = 2_000;
  let buffer: string[] = [];
  let bufBytes = 0;
  let timer: NodeJS.Timeout | null = null;

  async function flush() {
    if (buffer.length === 0) return;
    const payload = buffer.join("");
    buffer = [];
    bufBytes = 0;
    if (timer) {
      clearTimeout(timer);
      timer = null;
    }
    try {
      const res = await fetch(destUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/x-ndjson",
          Authorization: `Bearer ${bearer}`,
        },
        body: payload,
      });
      if (!res.ok) {
        process.stderr.write(
          `[log-shipper] destination returned ${res.status}\n`,
        );
      }
    } catch (err) {
      process.stderr.write(
        `[log-shipper] failed to ship logs: ${(err as Error).message}\n`,
      );
    }
  }

  const stream = new Writable({
    write(chunk, _enc, cb) {
      const line = chunk.toString();
      buffer.push(line);
      bufBytes += Buffer.byteLength(line);
      if (bufBytes >= FLUSH_BYTES) {
        void flush();
      } else if (!timer) {
        timer = setTimeout(() => {
          void flush();
        }, FLUSH_MS);
        // Don't keep the event loop alive for the flush timer.
        timer.unref?.();
      }
      cb();
    },
    final(cb) {
      void flush().finally(() => cb());
    },
  });

  // Best-effort drain on process exit so we don't drop the last batch.
  const onExit = () => {
    void flush();
  };
  process.once("beforeExit", onExit);
  process.once("SIGTERM", onExit);
  process.once("SIGINT", onExit);

  return stream;
}

const release = getRelease();

const baseOptions = {
  level: process.env.LOG_LEVEL ?? "info",
  base: {
    service: "api-server",
    // Pull from release.json (via getRelease) so /api/version, Sentry,
    // and structured logs all key off the same identifier — drift
    // here means "which release did this error happen on?" answers
    // depending on which tool you ask.
    release: release.version,
    sha: release.sha,
  },
  redact: {
    paths: [
      "req.headers.authorization",
      "req.headers.cookie",
      "req.headers['x-api-key']",
      "res.headers['set-cookie']",
      "*.password",
      "*.token",
      "*.accessToken",
      "*.refreshToken",
      "*.client_secret",
    ],
    censor: "[redacted]",
  },
};

function buildLogger() {
  // Dev: pino-pretty. Production: stdout always (the platform captures
  // it as the durable backstop) plus the optional HTTP shipper when
  // LOG_DESTINATION_URL is set.
  if (!isProduction) {
    return pino({
      ...baseOptions,
      transport: {
        target: "pino-pretty",
        options: { colorize: true },
      },
    });
  }
  const shipper = makeShipperStream();
  if (!shipper) {
    return pino(baseOptions);
  }
  // multistream sends every record to both stdout and the shipper.
  const streams: Array<{ stream: DestinationStream | NodeJS.WritableStream }> = [
    { stream: process.stdout },
    { stream: shipper },
  ];
  return pino(baseOptions, pino.multistream(streams));
}

export const logger = buildLogger();
