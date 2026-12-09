import { z } from "zod";
import { ROLES, STATUSES } from "@/lib/roles";
import { AD_PLACEMENTS } from "@/lib/types";

// Shared by server actions (authoritative) and forms (early feedback).

const trimmed = (max: number) => z.string().trim().max(max);
const optionalText = (max: number) => trimmed(max).optional().transform((v) => (v ? v : null));
const httpsUrl = z.string().trim().url().refine((u) => u.startsWith("https://"), "Use an https:// address");
const optionalHttpsUrl = z.union([z.literal(""), httpsUrl]).optional().transform((v) => (v ? v : null));
const isoDate = z.string().datetime({ offset: true });

export const gallerySchema = z
  .array(z.object({ url: httpsUrl, caption: trimmed(300).optional(), alt: trimmed(300).optional() }))
  .max(40);

export const newsInputSchema = z.object({
  id: z.number().int().positive().optional(),
  title: trimmed(300).min(3, "Write a headline (at least 3 characters)."),
  title_en: optionalText(300),
  excerpt: optionalText(600),
  content: z.string().max(400_000, "The article is too long."),
  category_id: z.number().int().positive().nullable(),
  tags: z.array(trimmed(60).min(1)).max(20).default([]),
  author_id: z.string().uuid().nullable(),
  author_name: optionalText(120),
  image_url: optionalHttpsUrl,
  image_caption: optionalText(400),
  image_alt: optionalText(300),
  gallery: gallerySchema.default([]),
  video_url: optionalHttpsUrl,
  seo_title: optionalText(120),
  seo_description: optionalText(320),
  seo_keywords: optionalText(300),
  slug: z
    .string()
    .trim()
    .max(120)
    .regex(/^[a-z0-9ऀ-ॿ]+(?:-[a-z0-9ऀ-ॿ]+)*$/u, "Slug: lowercase letters, Nepali letters, digits and single dashes only.")
    .or(z.literal(""))
    .optional(),
  status: z.enum(STATUSES),
  published_at: isoDate.nullable(),
  is_featured: z.boolean(),
  is_breaking: z.boolean(),
  is_editors_pick: z.boolean(),
  is_exclusive: z.boolean(),
  allow_comments: z.boolean(),
  /** Optimistic-locking token: the updated_at the editor loaded (prevents overwriting someone else's save) */
  expected_updated_at: z.string().nullable().optional(),
  autosave: z.boolean().optional(),
  /** Publish immediately with the server's current time, ignoring any scheduled time. */
  publish_now: z.boolean().optional(),
  facebook: z
    .object({
      share: z.boolean(),
      when: z.enum(["now", "with_article", "later"]),
      later_at: isoDate.nullable().optional(),
      post_type: z.enum(["link", "photo"]),
      message: trimmed(5000),
    })
    .optional(),
});
export type NewsInput = z.input<typeof newsInputSchema>;

/** "Share to Facebook" from the article list / Facebook log */
export const shareOptionsSchema = z
  .object({
    post_type: z.enum(["link", "photo"]).optional(),
    message: trimmed(5000).optional(),
    when: z.enum(["now", "later"]).optional(),
    later_at: isoDate.nullable().optional(),
  })
  .optional();

export const categorySchema = z.object({
  id: z.number().int().positive().optional(),
  name: trimmed(80).min(1, "Name is required."),
  name_english: optionalText(80),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug: lowercase English letters, digits and dashes (e.g. politics)."),
  description: optionalText(500),
  image_url: optionalHttpsUrl,
  seo_title: optionalText(120),
  seo_description: optionalText(320),
  color: z.string().trim().regex(/^(#[0-9a-fA-F]{6})?$/, "Colour must look like #c0272d").optional().transform((v) => (v ? v : null)),
  display_order: z.coerce.number().int().min(0).max(9999),
  is_active: z.boolean(),
  show_on_home: z.boolean(),
});

export const adSchema = z
  .object({
    id: z.number().int().positive().optional(),
    title: trimmed(120).min(1, "Title is required."),
    placement: z.enum(AD_PLACEMENTS),
    image_url: httpsUrl,
    link_url: optionalHttpsUrl,
    alt_text: optionalText(200),
    is_active: z.boolean(),
    starts_at: isoDate.nullable(),
    ends_at: isoDate.nullable(),
    sort_order: z.coerce.number().int().min(0).max(9999),
  })
  .refine((a) => !a.starts_at || !a.ends_at || a.starts_at < a.ends_at, { message: "End date must be after start date.", path: ["ends_at"] });

export const profileSchema = z.object({
  full_name: trimmed(100).min(2, "Name is required."),
  slug: z.string().trim().toLowerCase().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Profile URL: lowercase English letters, digits and dashes.").max(60),
  designation: optionalText(100),
  bio: optionalText(1500),
  avatar_url: optionalHttpsUrl,
  facebook_url: optionalHttpsUrl,
  twitter_url: optionalHttpsUrl,
  website_url: optionalHttpsUrl,
  show_on_team: z.boolean(),
});

export const newUserSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email."),
  full_name: trimmed(100).min(2, "Name is required."),
  role: z.enum(ROLES),
  password: z.string().min(10, "Temporary password: at least 10 characters.").max(72),
});

export const contactSchema = z.object({
  name: trimmed(100).min(2, "कृपया नाम लेख्नुहोस्।"),
  email: z.string().trim().toLowerCase().email("कृपया सही इमेल लेख्नुहोस्।").max(254),
  phone: trimmed(30).optional(),
  subject: trimmed(200).min(2, "विषय लेख्नुहोस्।"),
  message: trimmed(5000).min(5, "सन्देश लेख्नुहोस्।"),
});

export const commentSchema = z.object({
  news_id: z.coerce.number().int().positive(),
  name: trimmed(80).min(2, "नाम लेख्नुहोस्।"),
  body: trimmed(2000).min(2, "प्रतिक्रिया लेख्नुहोस्।"),
});

/** First error message of a failed parse, for showing to the user */
export const firstError = (e: z.ZodError) => e.issues[0]?.message ?? "Invalid input.";
