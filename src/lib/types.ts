import type { NewsStatus, Role } from "@/lib/roles";

export type Category = {
  id: number;
  slug: string;
  name: string;
  name_english: string | null;
  description: string | null;
  color: string | null;
  image_url: string | null;
  seo_title: string | null;
  seo_description: string | null;
  display_order: number | null;
  is_active: boolean;
  show_on_home: boolean;
};

export type Author = {
  id: string;
  full_name: string;
  slug: string | null;
  designation: string | null;
  bio: string | null;
  avatar_url: string | null;
  facebook_url: string | null;
  twitter_url: string | null;
  website_url: string | null;
};

export type Profile = Author & { role: Role; is_active: boolean; show_on_team: boolean; created_at: string };

export type GalleryImage = { url: string; caption?: string; alt?: string };

export type News = {
  id: number;
  slug: string;
  title: string;
  title_en: string | null;
  excerpt: string | null;
  content: string;
  content_format: "text" | "html";
  image_url: string | null;
  image_caption: string | null;
  image_alt: string | null;
  category_id: number | null;
  author_id: string | null;
  author_name: string | null;
  created_by: string | null;
  status: NewsStatus;
  is_breaking: boolean;
  is_featured: boolean;
  is_editors_pick: boolean;
  is_exclusive: boolean;
  allow_comments: boolean;
  video_url: string | null;
  gallery: GalleryImage[];
  seo_title: string | null;
  seo_description: string | null;
  seo_keywords: string | null;
  reading_minutes: number | null;
  published_at: string | null;
  views: number;
  source: string | null;
  created_at: string;
  updated_at: string;
  category?: Pick<Category, "id" | "slug" | "name"> | null;
  author?: Pick<Author, "id" | "full_name" | "slug" | "avatar_url" | "designation"> | null;
  tags?: { tag: Tag }[];
};

export type Tag = { id: number; name: string; slug: string };

/** Columns for list views (no article body) */
export const NEWS_CARD =
  "id,slug,title,title_en,excerpt,content_format,image_url,image_alt,is_breaking,is_featured,is_editors_pick,is_exclusive,video_url,published_at,views,reading_minutes,author_name,category:categories(id,slug,name),author:profiles!news_author_id_fkey(id,full_name,slug,avatar_url,designation)";

export type NewsCard = Pick<
  News,
  | "id" | "slug" | "title" | "title_en" | "excerpt" | "content_format" | "image_url" | "image_alt" | "is_breaking"
  | "is_featured" | "is_editors_pick" | "is_exclusive" | "video_url" | "published_at" | "views" | "reading_minutes"
  | "author_name" | "category" | "author"
>;

export const AD_PLACEMENTS = ["header", "home_banner", "sidebar", "category", "in_article", "footer"] as const;
export type AdPlacement = (typeof AD_PLACEMENTS)[number];
export const AD_PLACEMENT_LABEL: Record<AdPlacement, string> = {
  header: "Header (top of every page)",
  home_banner: "Homepage banner",
  sidebar: "Sidebar (home, article, category)",
  category: "Category page",
  in_article: "Inside article text",
  footer: "Footer (every page)",
};

export type Ad = {
  id: number;
  placement: AdPlacement;
  title: string;
  image_url: string;
  link_url: string | null;
  alt_text: string | null;
};

export type Comment = { id: number; author_name: string; body: string; created_at: string };

export type FbPublicationStatus = "not_shared" | "pending" | "publishing" | "published" | "failed";

export type FbPublication = {
  id: number;
  news_id: number;
  status: Exclude<FbPublicationStatus, "not_shared">;
  post_type: "link" | "photo";
  message: string;
  share_after: string | null;
  fb_post_id: string | null;
  fb_post_url: string | null;
  attempts: number;
  last_attempt_at: string | null;
  last_error: string | null;
  updated_at: string;
};

export type Media = {
  id: number;
  path: string;
  url: string;
  mime_type: string;
  size_bytes: number;
  width: number | null;
  height: number | null;
  alt_text: string | null;
  caption: string | null;
  folder: string;
  uploaded_by: string | null;
  created_at: string;
};
