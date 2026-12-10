import { describe, expect, it } from "vitest";
import { buildFacebookMessage, DEFAULT_FB_SETTINGS } from "@/lib/facebook/message";
import { parseSignedRequest } from "@/lib/facebook/signed-request";
import { createHmac } from "node:crypto";

describe("Facebook caption", () => {
  it("contains headline, summary, link and hashtags in order", () => {
    const msg = buildFacebookMessage({ title: "शीर्षक", excerpt: "सारांश", slug: "budget-2083", id: 9 }, { ...DEFAULT_FB_SETTINGS, intro: "🔴 ताजा" });
    const parts = msg.split("\n\n");
    expect(parts[0]).toBe("🔴 ताजा");
    expect(parts[1]).toBe("शीर्षक");
    expect(parts[2]).toBe("सारांश");
    expect(msg).toContain("https://nagarkotnetwork.com/n/9");
    expect(msg.trim().endsWith(DEFAULT_FB_SETTINGS.hashtags)).toBe(true);
  });
  it("skips empty parts", () => {
    const msg = buildFacebookMessage({ title: "T", excerpt: null, slug: null, id: 4 }, { hashtags: "", intro: "", default_post_type: "link" });
    expect(msg).toBe("T\n\nपूरा समाचार पढ्नुहोस्:\nhttps://nagarkotnetwork.com/n/4");
  });
  it("uses the full article URL before the article has an id", () => {
    const msg = buildFacebookMessage({ title: "T", excerpt: null, slug: "नयाँ-समाचार", id: 0 }, { hashtags: "", intro: "", default_post_type: "link" });
    expect(msg).toContain("https://nagarkotnetwork.com/news/%E0%A4%A8");
  });
});

describe("Meta signed_request", () => {
  const sign = (payload: object, secret = "test-app-secret") => {
    const body = Buffer.from(JSON.stringify(payload)).toString("base64url");
    const sig = createHmac("sha256", secret).update(body).digest("base64url");
    return `${sig}.${body}`;
  };
  it("accepts a correctly signed request", () => {
    expect(parseSignedRequest(sign({ algorithm: "HMAC-SHA256", user_id: "123" }))?.user_id).toBe("123");
  });
  it("rejects a wrong signature, wrong algorithm or garbage", () => {
    expect(parseSignedRequest(sign({ algorithm: "HMAC-SHA256", user_id: "123" }, "other-secret"))).toBeNull();
    expect(parseSignedRequest(sign({ algorithm: "none", user_id: "123" }))).toBeNull();
    expect(parseSignedRequest("abc")).toBeNull();
    expect(parseSignedRequest(null)).toBeNull();
  });
});
