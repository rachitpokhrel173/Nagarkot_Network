"use server";
import { updateTag } from "next/cache";
import { requirePermission, requireStaff } from "@/lib/auth";
import { can, type NewsStatus } from "@/lib/roles";
import { newsInputSchema, firstError, type NewsInput } from "@/lib/validation";
import { sanitizeArticleHtml } from "@/lib/content";
import { readingMinutes, slugify } from "@/lib/format";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { publishToFacebook, queueFacebookPublication } from "@/lib/facebook/publish";
import { act, dbMessage, logActivity, type ActionResult } from "./util";

type SaveData = { id: number; slug: string; status: NewsStatus; updated_at: string; facebook?: { ok: boolean; message: string; url?: string } };

const WRITER_STATUSES: NewsStatus[] = ["draft", "pending_review"];

/** A unique slug: the requested/derived base, with -2, -3… appended when taken by another article. */
async function uniqueSlug(base: string, excludeId?: number): Promise<string> {
  const root = slugify(base) || "news";
  if (!isServiceRoleConfigured()) return root; // the unique index still protects; save retries with a suffix
  const db = adminClient();
  const { data } = await db.from("news").select("id,slug").like("slug", `${root}%`).limit(200);
  const taken = new Set((data ?? []).filter((r) => r.id !== excludeId).map((r) => r.slug as string));
  if (!taken.has(root)) return root;
  for (let i = 2; i < 500; i++) if (!taken.has(`${root}-${i}`)) return `${root}-${i}`;
  return `${root}-${Date.now().toString(36)}`;
}

async function syncTags(db: Awaited<ReturnType<typeof requireStaff>>["supabase"], newsId: number, names: string[]) {
  const clean = [...new Map(names.map((n) => [n.trim().toLowerCase(), n.trim()])).values()].filter(Boolean).slice(0, 20);
  const ids: number[] = [];
  for (const name of clean) {
    const { data: found } = await db.from("tags").select("id").ilike("name", name.replace(/[%_\\]/g, "\\$&")).maybeSingle();
    if (found) {
      ids.push(found.id);
      continue;
    }
    const base = slugify(name) || `tag-${Date.now().toString(36)}`;
    let { data: made, error } = await db.from("tags").insert({ name, slug: base }).select("id").single();
    if (error?.code === "23505") ({ data: made, error } = await db.from("tags").insert({ name, slug: `${base}-${Date.now().toString(36)}` }).select("id").single());
    if (made) ids.push(made.id);
  }
  const { data: current } = await db.from("news_tags").select("tag_id").eq("news_id", newsId);
  const have = new Set((current ?? []).map((r) => r.tag_id as number));
  const remove = [...have].filter((t) => !ids.includes(t));
  if (remove.length) await db.from("news_tags").delete().eq("news_id", newsId).in("tag_id", remove);
  const add = ids.filter((t) => !have.has(t)).map((tag_id) => ({ news_id: newsId, tag_id }));
  if (add.length) await db.from("news_tags").insert(add);
}

/** Create or update an article. All workflow rules are re-checked here and again by the database. */
export async function saveNews(raw: NewsInput): Promise<ActionResult<SaveData>> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("news.create");
    const parsed = newsInputSchema.safeParse(raw);
    if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
    const v = parsed.data;
    const role = staff.role;
    const now = new Date();

    // ── existing article (RLS decides whether this person can see it) ──
    let existing: { id: number; status: NewsStatus; slug: string; updated_at: string; published_at: string | null; created_by: string | null; author_id: string | null } | null = null;
    if (v.id) {
      const { data } = await supabase.from("news").select("id,status,slug,updated_at,published_at,created_by,author_id").eq("id", v.id).maybeSingle();
      if (!data) return { ok: false, message: "Article not found, or you can't edit it." };
      existing = data;
      if (v.expected_updated_at && new Date(existing.updated_at).getTime() !== new Date(v.expected_updated_at).getTime()) {
        return { ok: false, code: "conflict", message: "Someone else saved this article after you opened it. Copy your changes, reload the page, and apply them again." };
      }
      if (!can(role, "news.edit_any") && existing.created_by !== staff.id && existing.author_id !== staff.id) {
        return { ok: false, message: "You can only edit your own articles." };
      }
      if (!can(role, "news.publish") && !WRITER_STATUSES.includes(existing.status)) {
        return { ok: false, message: "This article is with the editors and can no longer be changed by its writer." };
      }
    }

    // Autosave never touches a live article (that would publish half-finished edits).
    if (v.autosave && existing && !WRITER_STATUSES.includes(existing.status)) {
      return { ok: false, code: "skip", message: "Live articles are not autosaved." };
    }

    // ── status rules ──
    let status: NewsStatus = v.status;
    if (!can(role, "news.publish") && !WRITER_STATUSES.includes(status)) return { ok: false, message: "You can save drafts or submit for review. An editor publishes." };
    if (status === "approved" && !can(role, "news.approve")) return { ok: false, message: "Only editors can approve articles." };
    let publishedAt = v.published_at;
    if (v.publish_now && status === "published") publishedAt = now.toISOString();
    if (status === "published" || status === "scheduled") {
      if (!publishedAt) publishedAt = existing?.published_at && status === "published" ? existing.published_at : now.toISOString();
      status = new Date(publishedAt) > now ? "scheduled" : "published";
    }
    if ((status === "published" || status === "scheduled") && v.content.replace(/<[^>]+>/g, "").trim().length < 20) {
      return { ok: false, message: "The article text is too short to publish." };
    }

    const content = sanitizeArticleHtml(v.content);
    const flags = can(role, "news.flags")
      ? { is_featured: v.is_featured, is_breaking: v.is_breaking, is_editors_pick: v.is_editors_pick, is_exclusive: v.is_exclusive }
      : {};
    const author = can(role, "news.edit_any") ? { author_id: v.author_id, author_name: v.author_name } : existing ? {} : { author_id: staff.id, author_name: v.author_name };

    const wantSlug = v.slug ? slugify(v.slug) : "";
    const slug = existing
      ? wantSlug && wantSlug !== existing.slug
        ? await uniqueSlug(wantSlug, existing.id)
        : existing.slug
      : await uniqueSlug(wantSlug || v.title_en || v.title);

    const row: Record<string, unknown> = {
      title: v.title,
      title_en: v.title_en,
      excerpt: v.excerpt,
      content,
      content_format: "html",
      category_id: v.category_id,
      image_url: v.image_url,
      image_caption: v.image_caption,
      image_alt: v.image_alt,
      gallery: v.gallery,
      video_url: v.video_url,
      seo_title: v.seo_title,
      seo_description: v.seo_description,
      seo_keywords: v.seo_keywords,
      slug,
      status,
      published_at: status === "published" || status === "scheduled" ? publishedAt : (existing?.published_at ?? null),
      allow_comments: v.allow_comments,
      reading_minutes: readingMinutes(content),
      ...flags,
      ...author,
    };

    let saved: { id: number; slug: string; status: NewsStatus; updated_at: string; published_at: string | null } | null = null;
    for (let attempt = 0; attempt < 2 && !saved; attempt++) {
      const r = existing
        ? await supabase.from("news").update(row).eq("id", existing.id).select("id,slug,status,updated_at,published_at").single()
        : await supabase.from("news").insert(row).select("id,slug,status,updated_at,published_at").single();
      if (r.error?.code === "23505" && /slug/.test(r.error.message ?? "")) {
        row.slug = `${slug}-${Date.now().toString(36)}`;
        continue;
      }
      if (r.error || !r.data) return { ok: false, message: dbMessage(r.error) };
      saved = r.data;
    }
    if (!saved) return { ok: false, message: "Could not save. Please try again." };

    await syncTags(supabase, saved.id, v.tags);
    updateTag("news");
    updateTag("tags");

    // ── Facebook (never blocks the website publish) ──
    let facebook: SaveData["facebook"];
    const fb = v.facebook;
    if (fb?.share && !v.autosave) {
      if (!can(role, "facebook.publish")) facebook = { ok: false, message: "You don't have permission to share to Facebook." };
      else if (!isServiceRoleConfigured()) facebook = { ok: false, message: "Facebook sharing needs SUPABASE_SERVICE_ROLE_KEY on the server." };
      else if (saved.status !== "published" && saved.status !== "scheduled") facebook = { ok: false, message: "Facebook share not queued: the article is not being published." };
      else {
        const live = saved.status === "published" && saved.published_at && new Date(saved.published_at) <= new Date();
        const shareAfter = fb.when === "later" && fb.later_at ? fb.later_at : fb.when === "now" && live ? null : saved.published_at;
        const q = await queueFacebookPublication(saved.id, { post_type: fb.post_type === "photo" && !v.image_url ? "link" : fb.post_type, message: fb.message, share_after: shareAfter, requested_by: staff.id });
        if (!q.ok) facebook = q;
        else if (live && (fb.when === "now" || fb.when === "with_article") && (!shareAfter || new Date(shareAfter) <= new Date())) {
          const r = await publishToFacebook(saved.id);
          facebook = { ok: r.ok, message: r.ok ? "Shared to Facebook." : `Website published. Facebook failed: ${r.message}`, url: r.postUrl };
        } else {
          facebook = { ok: true, message: `Facebook share scheduled for ${new Date(shareAfter ?? saved.published_at!).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu" })} (Nepal time).` };
        }
      }
    }

    if (!v.autosave) {
      await logActivity(supabase, existing ? `updated:${saved.status}` : `created:${saved.status}`, "news", saved.id, v.title);
    }
    const label: Record<NewsStatus, string> = {
      draft: "Draft saved.",
      pending_review: "Submitted for review.",
      approved: "Approved.",
      scheduled: "Scheduled.",
      published: existing?.status === "published" ? "Article updated." : "Published.",
      archived: "Archived.",
    };
    return { ok: true, message: v.autosave ? "Autosaved." : label[saved.status], id: saved.id, slug: saved.slug, status: saved.status, updated_at: saved.updated_at, facebook };
  });
}

/** Quick status change from the list or the editor (publish, unpublish, approve, archive, submit…). */
export async function setNewsStatus(id: number, status: NewsStatus): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("news.create");
    if (!can(staff.role, "news.publish") && !WRITER_STATUSES.includes(status)) return { ok: false, message: "You don't have permission to do this." };
    if (status === "approved" && !can(staff.role, "news.approve")) return { ok: false, message: "Only editors can approve." };
    const { data: n } = await supabase.from("news").select("id,title,content,published_at,status").eq("id", id).maybeSingle();
    if (!n) return { ok: false, message: "Article not found." };
    const patch: Record<string, unknown> = { status };
    if (status === "published") {
      if (String(n.content ?? "").replace(/<[^>]+>/g, "").trim().length < 20) return { ok: false, message: "The article text is too short to publish." };
      // Publishing now: keep a past publish time (re-publish), otherwise use now.
      if (!n.published_at || new Date(n.published_at) > new Date()) patch.published_at = new Date().toISOString();
    }
    if (status === "scheduled" && (!n.published_at || new Date(n.published_at) <= new Date())) return { ok: false, message: "Set a future publish time in the editor to schedule." };
    const { error } = await supabase.from("news").update(patch).eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("news");
    return { ok: true, message: "Status updated." };
  });
}

export async function toggleNewsFlag(id: number, flag: "is_breaking" | "is_featured" | "is_editors_pick" | "is_exclusive", value: boolean): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("news.flags");
    const { error } = await supabase.from("news").update({ [flag]: value }).eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("news");
    return { ok: true, message: "Updated." };
  });
}

export async function duplicateNews(id: number): Promise<ActionResult<{ id: number }>> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("news.create");
    const { data: n } = await supabase.from("news").select("*").eq("id", id).maybeSingle();
    if (!n) return { ok: false, message: "Article not found." };
    const slug = await uniqueSlug(`${n.slug}-copy`);
    const { data, error } = await supabase
      .from("news")
      .insert({
        title: `${n.title} (प्रतिलिपि)`, title_en: n.title_en, excerpt: n.excerpt, content: n.content, content_format: n.content_format,
        category_id: n.category_id, image_url: n.image_url, image_caption: n.image_caption, image_alt: n.image_alt, gallery: n.gallery,
        video_url: n.video_url, seo_title: n.seo_title, seo_description: n.seo_description, seo_keywords: n.seo_keywords,
        author_id: can(staff.role, "news.edit_any") ? n.author_id : staff.id, author_name: n.author_name, allow_comments: n.allow_comments,
        slug, status: "draft", published_at: null, reading_minutes: n.reading_minutes,
      })
      .select("id")
      .single();
    if (error || !data) return { ok: false, message: dbMessage(error) };
    const { data: tags } = await supabase.from("news_tags").select("tag_id").eq("news_id", id);
    if (tags?.length) await supabase.from("news_tags").insert(tags.map((t) => ({ news_id: data.id, tag_id: t.tag_id })));
    return { ok: true, message: "Copy created as a draft.", id: data.id };
  });
}

/** Permanent delete (admins). Archive is the reversible alternative. */
export async function deleteNews(id: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("news.delete");
    const { error } = await supabase.from("news").delete().eq("id", id);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("news");
    return { ok: true, message: "Article deleted." };
  });
}

export type BulkAction = "publish" | "unpublish" | "archive" | "delete" | "breaking_on" | "breaking_off" | "featured_on" | "featured_off";

export async function bulkNews(ids: number[], action: BulkAction): Promise<ActionResult<{ done: number; failed: number }>> {
  return act(async () => {
    const list = [...new Set(ids)].filter((x) => Number.isSafeInteger(x)).slice(0, 100);
    if (!list.length) return { ok: false, message: "Select at least one article." };
    let done = 0;
    let failed = 0;
    for (const id of list) {
      const r =
        action === "publish" ? await setNewsStatus(id, "published")
        : action === "unpublish" ? await setNewsStatus(id, "draft")
        : action === "archive" ? await setNewsStatus(id, "archived")
        : action === "delete" ? await deleteNews(id)
        : await toggleNewsFlag(id, action.startsWith("breaking") ? "is_breaking" : "is_featured", action.endsWith("_on"));
      if (r.ok) done++;
      else failed++;
    }
    return { ok: failed === 0, message: `${done} updated${failed ? `, ${failed} failed (permission or validation)` : ""}.`, done, failed };
  });
}

/** Restores an earlier version's text. The current text is kept as a revision automatically. */
export async function restoreRevision(newsId: number, revisionId: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("news.create");
    const { data: rev } = await supabase.from("news_revisions").select("title,title_en,excerpt,content,content_format").eq("id", revisionId).eq("news_id", newsId).maybeSingle();
    if (!rev) return { ok: false, message: "Revision not found." };
    const { error } = await supabase.from("news").update(rev).eq("id", newsId);
    if (error) return { ok: false, message: dbMessage(error) };
    updateTag("news");
    return { ok: true, message: "Revision restored." };
  });
}

/** Headlines that look like this one (duplicate warning in the editor). */
export async function similarHeadlines(title: string, excludeId?: number): Promise<{ id: number; title: string; status: string }[]> {
  const { supabase } = await requireStaff();
  const t = title.trim();
  if (t.length < 8) return [];
  const probe = t.slice(0, 40).replace(/[%_\\]/g, "\\$&");
  let q = supabase.from("news").select("id,title,status").ilike("title", `%${probe}%`).order("created_at", { ascending: false }).limit(5);
  if (excludeId) q = q.neq("id", excludeId);
  const { data } = await q;
  return (data ?? []) as { id: number; title: string; status: string }[];
}
