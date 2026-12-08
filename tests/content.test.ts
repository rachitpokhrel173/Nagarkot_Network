import { describe, expect, it } from "vitest";
import { articleHtml, escapeHtml, sanitizeArticleHtml, splitForAd } from "@/lib/content";

describe("article HTML sanitising", () => {
  it("removes scripts, event handlers and javascript: links", () => {
    const out = sanitizeArticleHtml(`<p onclick="x()">Hi<script>alert(1)</script></p><a href="javascript:alert(1)">x</a><img src="x" onerror="alert(1)">`);
    expect(out).not.toMatch(/script|onclick|onerror|javascript:/i);
    expect(out).toContain("<p>Hi</p>");
  });
  it("keeps editor formatting", () => {
    const html = `<h2>Heading</h2><p style="text-align: center"><strong>b</strong> <em>i</em> <u>u</u></p><blockquote><p>q</p></blockquote><ul><li>x</li></ul>`;
    const out = sanitizeArticleHtml(html);
    for (const tag of ["<h2>", "<strong>", "<em>", "<u>", "<blockquote>", "<ul>", "text-align:center"]) expect(out.replace(/\s/g, "")).toContain(tag.replace(/\s/g, ""));
  });
  it("only allows YouTube iframes and https images", () => {
    expect(sanitizeArticleHtml(`<iframe src="https://evil.example/x"></iframe>`)).not.toContain("iframe");
    expect(sanitizeArticleHtml(`<iframe src="https://www.youtube-nocookie.com/embed/abc"></iframe>`)).toContain("youtube-nocookie.com/embed/abc");
    expect(sanitizeArticleHtml(`<img src="http://x.com/a.jpg">`)).not.toContain("http://x.com");
  });
  it("opens external links safely", () => {
    const out = sanitizeArticleHtml(`<a href="https://example.com">x</a>`);
    expect(out).toContain('rel="noopener noreferrer nofollow"');
    expect(out).toContain('target="_blank"');
  });
});

describe("legacy content", () => {
  it("turns plain text into escaped paragraphs", () => {
    const out = articleHtml({ content: "पहिलो अनुच्छेद\n\nदोस्रो <b>अनुच्छेद</b>", content_format: "text" });
    expect(out).toContain("<p>पहिलो अनुच्छेद</p>");
    expect(out).not.toContain("<b>");
    expect(out).toContain("&lt;b&gt;");
  });
  it("escapes HTML", () => {
    expect(escapeHtml(`<a href="x">&'`)).toBe("&lt;a href=&quot;x&quot;&gt;&amp;&#39;");
  });
  it("splits long articles for the in-article ad without losing text", () => {
    const html = Array.from({ length: 8 }, (_, i) => `<p>para ${i}</p>`).join("");
    const [a, b] = splitForAd(html);
    expect(a + b).toBe(html);
    expect(a.length).toBeGreaterThan(0);
    expect(b.length).toBeGreaterThan(0);
  });
});
