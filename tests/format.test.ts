import { describe, expect, it } from "vitest";
import { countWords, excerptOf, newsPath, readingMinutes, slugify, toNepaliDigits, videoEmbedUrl } from "@/lib/format";

describe("slugify", () => {
  it("makes lowercase dashed English slugs", () => {
    expect(slugify("  Hello, World! 2083  ")).toBe("hello-world-2083");
  });
  it("keeps Nepali letters (so Nepali-only headlines still get a readable slug)", () => {
    const s = slugify("नगरकोटमा पर्यटक बढे");
    expect(s).toMatch(/^[a-z0-9ऀ-ॿ-]+$/u);
    expect(s).toContain("नगरकोटमा");
    expect(s).not.toMatch(/--|^-|-$/);
  });
  it("matches the slug rule the editor validates against", () => {
    const rule = /^[a-z0-9ऀ-ॿ]+(?:-[a-z0-9ऀ-ॿ]+)*$/u;
    for (const t of ["Breaking: Budget 2083/84", "काठमाडौं — बाढी", "  multiple   spaces  ", "a--b"]) {
      const s = slugify(t);
      if (s) expect(s).toMatch(rule);
    }
  });
  it("respects the maximum length", () => {
    expect(slugify("a".repeat(300)).length).toBeLessThanOrEqual(90);
  });
});

describe("text helpers", () => {
  it("counts words and reading time", () => {
    expect(countWords("एक दुई तीन")).toBe(3);
    expect(countWords("   ")).toBe(0);
    expect(readingMinutes("<p>word</p>")).toBe(1);
    expect(readingMinutes(`<p>${"शब्द ".repeat(900)}</p>`)).toBe(5);
  });
  it("builds excerpts from the summary or the body without HTML", () => {
    expect(excerptOf({ excerpt: "सारांश", content: "x" })).toBe("सारांश");
    const e = excerptOf({ excerpt: null, content: "<p>Hello <b>world</b></p>" });
    expect(e).toContain("Hello world");
    expect(e).not.toContain("<");
  });
  it("converts digits to Nepali", () => {
    expect(toNepaliDigits("2083-05")).toBe("२०८३-०५");
  });
});

describe("URLs", () => {
  it("uses the slug, falling back to the id", () => {
    expect(newsPath({ slug: "budget-2083", id: 5 })).toBe("/news/budget-2083");
    expect(newsPath({ slug: null, id: 5 })).toBe("/news/5");
    expect(newsPath({ slug: "नगरकोट", id: 5 })).toBe(`/news/${encodeURIComponent("नगरकोट")}`);
  });
  it("only embeds known video hosts", () => {
    expect(videoEmbedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(videoEmbedUrl("https://evil.example/watch?v=dQw4w9WgXcQ")).toBeNull();
    expect(videoEmbedUrl("javascript:alert(1)")).toBeNull();
    expect(videoEmbedUrl(null)).toBeNull();
  });
});
