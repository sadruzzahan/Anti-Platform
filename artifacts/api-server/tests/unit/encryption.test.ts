import { describe, it, expect } from "vitest";
import { encrypt, decrypt, blindIndex } from "@workspace/db";

describe("encryption", () => {
  it("round-trips arbitrary strings", () => {
    const plain = "hello world — 𝛺 unicode";
    const ct = encrypt(plain);
    expect(ct).toMatch(/^v1:/);
    expect(decrypt(ct)).toBe(plain);
  });

  it("produces non-deterministic ciphertext (random IV)", () => {
    const a = encrypt("same input");
    const b = encrypt("same input");
    expect(a).not.toBe(b);
    expect(decrypt(a)).toBe(decrypt(b));
  });

  it("blindIndex is deterministic for equal inputs", () => {
    expect(blindIndex("foo@bar.com")).toBe(blindIndex("foo@bar.com"));
    expect(blindIndex("foo@bar.com")).not.toBe(blindIndex("baz@bar.com"));
  });

  it("decrypt rejects malformed ciphertext", () => {
    expect(() => decrypt("not-ciphertext")).toThrow(/malformed/);
    expect(() => decrypt("v1:only:three")).toThrow(/malformed/);
  });
});
