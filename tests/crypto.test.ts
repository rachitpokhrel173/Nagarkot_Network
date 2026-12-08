import { describe, expect, it } from "vitest";
import { decryptSecret, encryptSecret, redact, safeEqual } from "@/lib/crypto";

describe("token encryption", () => {
  it("round-trips and never stores the plain value", () => {
    const token = "EAAB-page-token-1234567890";
    const sealed = encryptSecret(token);
    expect(sealed).not.toContain(token);
    expect(sealed.startsWith("v1.")).toBe(true);
    expect(decryptSecret(sealed)).toBe(token);
  });
  it("uses a fresh IV each time", () => {
    expect(encryptSecret("same")).not.toBe(encryptSecret("same"));
  });
  it("rejects tampered ciphertext", () => {
    const [v, iv, tag, data] = encryptSecret("secret").split(".");
    const flipped = Buffer.from(data, "base64");
    flipped[0] ^= 1;
    expect(() => decryptSecret([v, iv, tag, flipped.toString("base64")].join("."))).toThrow();
    expect(() => decryptSecret("garbage")).toThrow();
  });
});

describe("helpers", () => {
  it("compares in constant time and handles different lengths", () => {
    expect(safeEqual("abc", "abc")).toBe(true);
    expect(safeEqual("abc", "abd")).toBe(false);
    expect(safeEqual("abc", "abcd")).toBe(false);
  });
  it("never prints a whole token", () => {
    const r = redact("EAABsecretsecretsecret");
    expect(r).not.toContain("secretsecret");
    expect(redact("short")).toBe("***");
  });
});
