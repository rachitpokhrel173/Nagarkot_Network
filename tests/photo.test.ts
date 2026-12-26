import { describe, expect, it } from "vitest";
import { articleHtml } from "@/lib/content";
import { photoSrcSet, photoThumb } from "@/lib/photo";
import { allCopyPaths, copyPath, copyWidthsFor } from "@/lib/photo-copies";

const BASE = "https://test.supabase.co/storage/v1/object/public/news-images/2026/12/";
const NEW = `${BASE}a-1a2b3c4d-w2000`;

describe("photo copies", () => {
  it("only makes copies smaller than the original", () => {
    expect(copyWidthsFor(2000)).toEqual([480, 1080]);
    expect(copyWidthsFor(1080)).toEqual([480]);
    expect(copyWidthsFor(480)).toEqual([]);
  });
  it("names copies beside the original and skips GIFs", () => {
    expect(copyPath("2026/12/a-1a2b3c4d-w2000.webp", 480)).toBe("2026/12/a-1a2b3c4d-w2000.480.webp");
    expect(allCopyPaths("2026/12/a-1a2b3c4d.gif")).toEqual([]);
  });
  it("offers the copies plus the original for new uploads", () => {
    expect(photoSrcSet(`${NEW}.webp`)).toBe(`${NEW}.480.webp 480w, ${NEW}.1080.webp 1080w, ${NEW}.webp 2000w`);
    expect(photoThumb(`${NEW}.webp`)).toBe(`${NEW}.480.webp`);
  });
  it("never points at copies that do not exist", () => {
    for (const url of [`${BASE}old-1a2b3c4d.webp`, `${BASE}tiny-1a2b3c4d-w300.webp`, `${BASE}anim-1a2b3c4d.gif`, "https://example.com/a-1a2b3c4d-w2000.webp"]) {
      expect(photoSrcSet(url)).toBe(undefined);
      expect(photoThumb(url)).toBe(url);
    }
  });
  it("adds copies to photos inside articles and leaves other images alone", () => {
    const html = articleHtml({ content_format: "html", content: `<p>x</p><img src="${NEW}.webp" alt="फोटो"><img src="https://example.com/b.jpg">` });
    expect(html).toContain(`srcset="${NEW}.480.webp 480w,`);
    expect(html).toContain(`alt="फोटो"`);
    expect(html.match(/srcset=/g)?.length).toBe(1);
  });
});
