import "server-only";
import { cacheLife, cacheTag, io } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { NEWS_CARD, type Ad, type Author, type Category, type Comment, type News, type NewsCard, type Tag } from "@/lib/types";

// Public reads: cookie-less anon client (RLS only returns live articles), cached and tagged.
// Admin saves call updateTag("news") so edits show at once; scheduled articles appear when the
// short cache window ends, and the cron job also revalidates when it flips them to published.

const LIVE = ["published", "scheduled"];

function live(select = NEWS_CARD, count = false) {
  const db = publicClient();
  if (!db) return null;
  return db
    .from("news")
    .select(select, count ? { count: "exact" } : undefined)
    .in("status", LIVE)
    .lte("published_at", new Date().toISOString());
}

const cards = (data: unknown) => (data ?? []) as NewsCard[];

export async function getCategories(): Promise<Category[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("categories");
  const db = publicClient();
  if (!db) return [];
  const { data } = await db.from("categories").select("*").eq("is_active", true).order("display_order").order("name");
  return (data ?? []) as Category[];
}

export async function getCategoryBySlug(slug: string): Promise<Category | null> {
  return (await getCategories()).find((c) => c.slug === slug) ?? null;
}

export async function getLatest(limit = 20, offset = 0): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live();
  if (!q) return [];
  const { data } = await q.order("published_at", { ascending: false }).range(offset, offset + limit - 1);
  return cards(data);
}

type Flag = "is_breaking" | "is_featured" | "is_editors_pick" | "is_exclusive";
export async function getFlagged(flag: Flag, limit = 6): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live();
  if (!q) return [];
  const { data } = await q.eq(flag, true).order("published_at", { ascending: false }).limit(limit);
  return cards(data);
}

export async function getVideos(limit = 4): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live();
  if (!q) return [];
  const { data } = await q.not("video_url", "is", null).neq("video_url", "").order("published_at", { ascending: false }).limit(limit);
  return cards(data);
}

/** Articles with a photo gallery; topped up with recent photo stories */
export async function getPhotoStories(limit = 6): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live();
  if (!q) return [];
  const { data } = await q.neq("gallery", "[]").order("published_at", { ascending: false }).limit(limit);
  const withGallery = cards(data);
  if (withGallery.length >= limit) return withGallery;
  const q2 = live();
  const { data: more } = await q2!.not("image_url", "is", null).order("published_at", { ascending: false }).limit(limit * 2);
  const seen = new Set(withGallery.map((n) => n.id));
  return [...withGallery, ...cards(more).filter((n) => !seen.has(n.id))].slice(0, limit);
}

/** Most read: highest total views among articles from the last 30 days */
export async function getPopular(limit = 6): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live();
  if (!q) return [];
  const since = new Date(Date.now() - 30 * 864e5).toISOString();
  const { data } = await q.gte("published_at", since).order("views", { ascending: false }).limit(limit);
  return cards(data);
}

/** Trending: most views in the last 2 days (daily totals) */
export async function getTrending(limit = 6): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const db = publicClient();
  if (!db) return [];
  const { data, error } = await db.rpc("trending_news", { days: 2 }).select(NEWS_CARD).limit(limit);
  if (error) return [];
  return cards(data);
}

export async function getByCategory(categoryId: number, limit = 20, offset = 0): Promise<{ items: NewsCard[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live(NEWS_CARD, true);
  if (!q) return { items: [], total: 0 };
  const { data, count } = await q.eq("category_id", categoryId).order("published_at", { ascending: false }).range(offset, offset + limit - 1);
  return { items: cards(data), total: count ?? 0 };
}

const ARTICLE_SELECT =
  "*, category:categories(id,slug,name), author:profiles!news_author_id_fkey(id,full_name,slug,avatar_url,designation,bio), tags:news_tags(tag:tags(id,name,slug))";

export async function getArticleBySlug(slug: string): Promise<News | null> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news", `news-slug-${slug.slice(0, 200)}`);
  const q = live(ARTICLE_SELECT);
  if (!q) return null;
  const { data } = await q.eq("slug", slug).maybeSingle();
  return (data as unknown as News) ?? null;
}

/** Old numeric links (/news/123, article.html?id=123) → slug */
export async function getSlugById(id: number): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("news");
  const q = live("slug");
  if (!q || !Number.isSafeInteger(id)) return null;
  const { data } = await q.eq("id", id).maybeSingle();
  return (data as { slug: string } | null)?.slug ?? null;
}

export async function getRelated(article: Pick<News, "id" | "category_id">, tagIds: number[], limit = 6): Promise<NewsCard[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const db = publicClient();
  if (!db) return [];
  let ids: number[] = [];
  if (tagIds.length) {
    const { data } = await db.from("news_tags").select("news_id").in("tag_id", tagIds).neq("news_id", article.id).limit(50);
    ids = [...new Set((data ?? []).map((r) => r.news_id as number))];
  }
  const byTag = ids.length ? cards((await live()!.in("id", ids).order("published_at", { ascending: false }).limit(limit)).data) : [];
  if (byTag.length >= limit || !article.category_id) return byTag;
  const { data } = await live()!
    .eq("category_id", article.category_id)
    .neq("id", article.id)
    .order("published_at", { ascending: false })
    .limit(limit);
  const seen = new Set(byTag.map((n) => n.id));
  return [...byTag, ...cards(data).filter((n) => !seen.has(n.id))].slice(0, limit);
}

/** Not cached: search terms are endless. Uses the search_news() database function. */
export async function searchNews(term: string, page = 1, perPage = 15): Promise<{ items: NewsCard[]; total: number }> {
  await io(); // uncached, per-request read
  const db = publicClient();
  const t = term.trim().slice(0, 80);
  if (!db || t.length < 2) return { items: [], total: 0 };
  const from = (page - 1) * perPage;
  const { data, count, error } = await db
    .rpc("search_news", { q: t }, { count: "exact" })
    .select(NEWS_CARD)
    .order("published_at", { ascending: false })
    .range(from, from + perPage - 1);
  if (error) return { items: [], total: 0 };
  return { items: cards(data), total: count ?? 0 };
}

export async function searchSuggestions(term: string): Promise<{ title: string; slug: string; id: number }[]> {
  await io(); // uncached, per-request read
  const db = publicClient();
  const t = term.trim().slice(0, 60);
  if (!db || t.length < 2) return [];
  const { data } = await db.rpc("search_news", { q: t }).select("id,slug,title").order("published_at", { ascending: false }).limit(6);
  return (data ?? []) as { title: string; slug: string; id: number }[];
}

export async function getTeam(): Promise<(Author & { role: string })[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("team");
  const db = publicClient();
  if (!db) return [];
  const { data } = await db
    .from("profiles")
    .select("id,full_name,slug,designation,bio,avatar_url,facebook_url,twitter_url,website_url,role")
    .order("full_name");
  const order = ["super_admin", "admin", "editor", "journalist", "author", "social_media"];
  return ((data ?? []) as (Author & { role: string })[]).sort((a, b) => order.indexOf(a.role) - order.indexOf(b.role));
}

export async function getAuthorBySlug(slug: string): Promise<Author | null> {
  return (await getTeam()).find((a) => a.slug === slug) ?? null;
}

export async function getByAuthor(authorId: string, limit = 20, offset = 0): Promise<{ items: NewsCard[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live(NEWS_CARD, true);
  if (!q) return { items: [], total: 0 };
  const { data, count } = await q.eq("author_id", authorId).order("published_at", { ascending: false }).range(offset, offset + limit - 1);
  return { items: cards(data), total: count ?? 0 };
}

export async function getTagBySlug(slug: string): Promise<Tag | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("tags");
  const db = publicClient();
  if (!db) return null;
  const { data } = await db.from("tags").select("id,name,slug").eq("slug", slug).maybeSingle();
  return (data as Tag) ?? null;
}

export async function getByTag(tagId: number, limit = 20, offset = 0): Promise<{ items: NewsCard[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live(`${NEWS_CARD},nt:news_tags!inner(tag_id)`, true);
  if (!q) return { items: [], total: 0 };
  const { data, count } = await q.eq("nt.tag_id", tagId).order("published_at", { ascending: false }).range(offset, offset + limit - 1);
  return { items: cards(data), total: count ?? 0 };
}

export async function getAds(): Promise<Ad[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("ads");
  const db = publicClient();
  if (!db) return [];
  const { data } = await db.from("ads").select("id,placement,title,image_url,link_url,alt_text").order("sort_order");
  return (data ?? []) as Ad[];
}

export async function getSitemapEntries() {
  "use cache";
  cacheLife("hours");
  cacheTag("news");
  const q = live("id,slug,updated_at,published_at");
  if (!q) return [];
  const { data } = await q.order("published_at", { ascending: false }).limit(5000);
  return (data ?? []) as unknown as { id: number; slug: string; updated_at: string; published_at: string }[];
}

/** An article's old slug → its current slug (only for live articles) */
export async function resolveOldSlug(slug: string): Promise<string | null> {
  "use cache";
  cacheLife("hours");
  cacheTag("news");
  const db = publicClient();
  if (!db) return null;
  const { data, error } = await db.rpc("resolve_old_slug", { s: slug });
  return error ? null : ((data as string | null) ?? null);
}

export async function getComments(newsId: number): Promise<Comment[]> {
  "use cache";
  cacheLife("minutes");
  cacheTag("comments", `comments-${newsId}`);
  const db = publicClient();
  if (!db) return [];
  const { data } = await db
    .from("comments")
    .select("id,author_name,body,created_at")
    .eq("news_id", newsId)
    .eq("status", "approved")
    .order("created_at", { ascending: true })
    .limit(200);
  return (data ?? []) as Comment[];
}

/** Google News sitemap: articles from the last 2 days */
export async function getNewsSitemapEntries() {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  const q = live("id,slug,title,published_at,seo_keywords");
  if (!q) return [];
  const since = new Date(Date.now() - 2 * 864e5).toISOString();
  const { data } = await q.gte("published_at", since).order("published_at", { ascending: false }).limit(1000);
  return (data ?? []) as unknown as { id: number; slug: string; title: string; published_at: string; seo_keywords: string | null }[];
}

export async function getTags(limit = 30): Promise<(Tag & { count: number })[]> {
  "use cache";
  cacheLife("hours");
  cacheTag("tags", "news");
  const db = publicClient();
  if (!db) return [];
  const { data } = await db.from("tags").select("id,name,slug,news_tags(count)").limit(500);
  return ((data ?? []) as unknown as (Tag & { news_tags: { count: number }[] })[])
    .map((t) => ({ id: t.id, name: t.name, slug: t.slug, count: t.news_tags?.[0]?.count ?? 0 }))
    .filter((t) => t.count > 0)
    .sort((a, b) => b.count - a.count)
    .slice(0, limit);
}

/** Paged listings for /latest, /videos and /photos */
export async function getPaged(kind: "latest" | "videos" | "photos", limit = 20, offset = 0): Promise<{ items: NewsCard[]; total: number }> {
  "use cache";
  cacheLife("minutes");
  cacheTag("news");
  let q = live(NEWS_CARD, true);
  if (!q) return { items: [], total: 0 };
  if (kind === "videos") q = q.not("video_url", "is", null).neq("video_url", "");
  if (kind === "photos") q = q.not("image_url", "is", null);
  const { data, count } = await q.order("published_at", { ascending: false }).range(offset, offset + limit - 1);
  return { items: cards(data), total: count ?? 0 };
}
