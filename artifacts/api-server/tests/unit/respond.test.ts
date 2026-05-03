import { describe, it, expect, vi } from "vitest";
import { z } from "zod";
import { badRequest, notFound, parseOrFail } from "../../src/lib/respond";
import type { Response } from "express";

function makeRes() {
  const res = {
    status: vi.fn().mockReturnThis(),
    json: vi.fn().mockReturnThis(),
  };
  return res as unknown as Response & {
    status: ReturnType<typeof vi.fn>;
    json: ReturnType<typeof vi.fn>;
  };
}

describe("respond", () => {
  it("badRequest sets 400 and json error", () => {
    const res = makeRes();
    badRequest(res, "nope");
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({ error: "nope" });
  });

  it("notFound defaults to 'Not found'", () => {
    const res = makeRes();
    notFound(res);
    expect(res.status).toHaveBeenCalledWith(404);
    expect(res.json).toHaveBeenCalledWith({ error: "Not found" });
  });

  it("parseOrFail returns parsed data on success", () => {
    const res = makeRes();
    const data = parseOrFail(z.object({ a: z.number() }), { a: 1 }, res);
    expect(data).toEqual({ a: 1 });
    expect(res.status).not.toHaveBeenCalled();
  });

  it("parseOrFail returns null + 400 with path on failure", () => {
    const res = makeRes();
    const data = parseOrFail(
      z.object({ a: z.number() }),
      { a: "x" },
      res,
    );
    expect(data).toBeNull();
    expect(res.status).toHaveBeenCalledWith(400);
    const call = res.json.mock.calls[0][0] as { error: string };
    expect(call.error).toMatch(/^a: /);
  });
});
