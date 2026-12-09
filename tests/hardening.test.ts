import { describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import { isValidTokenKey } from "@/lib/server-env";
import { shareOptionsSchema } from "@/lib/validation";
import { checkFormToken, formToken } from "@/lib/request";

// Regression tests for the production-handover hardening (see SECURITY-AUDIT.md).

describe("TOKEN_ENCRYPTION_KEY format check", () => {
  it("accepts 32 random bytes in base64", () => {
    expect(isValidTokenKey(randomBytes(32).toString("base64"))).toBe(true);
  });
  it("rejects keys that would make encryption throw (the Facebook callback used to fail with HTTP 500)", () => {
    expect(isValidTokenKey("")).toBe(false);
    expect(isValidTokenKey("my-secret-key")).toBe(false); // not base64
    expect(isValidTokenKey(randomBytes(16).toString("base64"))).toBe(false); // 16 bytes: AES-128 size
    expect(isValidTokenKey(randomBytes(32).toString("hex"))).toBe(false); // hex, decodes to 48 bytes
    expect(isValidTokenKey(randomBytes(32).toString("base64url").replace(/[-_]/g, "") + "-_")).toBe(false);
  });
});

describe("Share to Facebook options", () => {
  it("accepts the editor's options and no options at all", () => {
    expect(shareOptionsSchema.safeParse(undefined).success).toBe(true);
    expect(shareOptionsSchema.safeParse({ post_type: "photo", when: "later", later_at: "2026-12-10T04:15:00.000Z", message: "शीर्षक" }).success).toBe(true);
  });
  it("rejects unknown post types, bad dates and oversized captions", () => {
    expect(shareOptionsSchema.safeParse({ post_type: "video" }).success).toBe(false);
    expect(shareOptionsSchema.safeParse({ when: "later", later_at: "tomorrow" }).success).toBe(false);
    expect(shareOptionsSchema.safeParse({ message: "x".repeat(5001) }).success).toBe(false);
  });
});

describe("Public form timing token", () => {
  it("rejects submissions that are too fast, too old or tampered", () => {
    const now = Date.now();
    expect(checkFormToken(formToken(now - 2000), 1500)).toBe(true);
    expect(checkFormToken(formToken(now - 500), 1500)).toBe(false);
    expect(checkFormToken(formToken(now - 2 * 864e5))).toBe(false);
    const t = formToken(now - 5000);
    expect(checkFormToken(t.slice(0, -1) + (t.endsWith("A") ? "B" : "A"))).toBe(false);
    expect(checkFormToken("")).toBe(false);
  });
});
