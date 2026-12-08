import { describe, expect, it } from "vitest";
import { adSchema, categorySchema, contactSchema, newsInputSchema, newUserSchema } from "@/lib/validation";

const base = {
  title: "नगरकोटमा पर्यटक बढे",
  content: "<p>समाचार</p>",
  category_id: 1,
  author_id: null,
  status: "draft" as const,
  published_at: null,
  is_featured: false,
  is_breaking: false,
  is_editors_pick: false,
  is_exclusive: false,
  allow_comments: true,
};

describe("article input", () => {
  it("accepts a minimal draft and normalises empty optionals to null", () => {
    const r = newsInputSchema.parse({ ...base, excerpt: "", image_url: "" });
    expect(r.excerpt).toBeNull();
    expect(r.image_url).toBeNull();
    expect(r.tags).toEqual([]);
  });
  it("requires a headline", () => {
    expect(newsInputSchema.safeParse({ ...base, title: " " }).success).toBe(false);
  });
  it("only accepts https images and known statuses", () => {
    expect(newsInputSchema.safeParse({ ...base, image_url: "http://x.com/a.jpg" }).success).toBe(false);
    expect(newsInputSchema.safeParse({ ...base, image_url: "javascript:alert(1)" }).success).toBe(false);
    expect(newsInputSchema.safeParse({ ...base, status: "live" }).success).toBe(false);
  });
  it("validates slugs (English or Nepali, single dashes)", () => {
    expect(newsInputSchema.safeParse({ ...base, slug: "budget-2083" }).success).toBe(true);
    expect(newsInputSchema.safeParse({ ...base, slug: "नगरकोट-समाचार" }).success).toBe(true);
    expect(newsInputSchema.safeParse({ ...base, slug: "Bad Slug" }).success).toBe(false);
    expect(newsInputSchema.safeParse({ ...base, slug: "../etc" }).success).toBe(false);
  });
  it("validates the Facebook options", () => {
    const ok = newsInputSchema.safeParse({ ...base, facebook: { share: true, when: "later", later_at: "2026-12-08T10:00:00.000Z", post_type: "photo", message: "hi" } });
    expect(ok.success).toBe(true);
    expect(newsInputSchema.safeParse({ ...base, facebook: { share: true, when: "tomorrow", post_type: "link", message: "" } }).success).toBe(false);
  });
});

describe("other forms", () => {
  it("category slug is English only", () => {
    const c = { name: "राजनीति", slug: "politics", display_order: 1, is_active: true, show_on_home: true };
    expect(categorySchema.safeParse(c).success).toBe(true);
    expect(categorySchema.safeParse({ ...c, slug: "राजनीति" }).success).toBe(false);
  });
  it("ad end must be after start", () => {
    const a = { title: "Ad", placement: "sidebar", image_url: "https://x.com/a.png", is_active: true, sort_order: 0 };
    expect(adSchema.safeParse({ ...a, starts_at: "2026-12-10T00:00:00Z", ends_at: "2026-12-01T00:00:00Z" }).success).toBe(false);
    expect(adSchema.safeParse({ ...a, starts_at: null, ends_at: null }).success).toBe(true);
    expect(adSchema.safeParse({ ...a, placement: "popup", starts_at: null, ends_at: null }).success).toBe(false);
  });
  it("new users need a valid role and a strong-enough temporary password", () => {
    const u = { email: "a@b.com", full_name: "Ram", role: "journalist", password: "longenough1" };
    expect(newUserSchema.safeParse(u).success).toBe(true);
    expect(newUserSchema.safeParse({ ...u, role: "owner" }).success).toBe(false);
    expect(newUserSchema.safeParse({ ...u, password: "short" }).success).toBe(false);
  });
  it("contact form requires a valid email", () => {
    expect(contactSchema.safeParse({ name: "Ram", email: "nope", subject: "Hi", message: "Hello there" }).success).toBe(false);
  });
});
