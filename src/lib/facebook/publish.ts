import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { SITE_URL } from "@/lib/env";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { graph, postUrl } from "./graph";
import { getActiveConnectionWithToken, markConnection } from "./connection";
import { DEFAULT_FB_SETTINGS, articleUrl, buildFacebookMessage, shortArticleUrl, type FacebookSettings } from "./message";

export { DEFAULT_FB_SETTINGS, articleUrl, buildFacebookMessage, type FacebookSettings };

// Facebook Page publishing. Every function here runs on the server with the service role, after the
// caller's permission has been checked. A Facebook failure is recorded on the article's publication
// record and never affects the article itself.

export async function getFacebookSettings(): Promise<FacebookSettings> {
  if (!isServiceRoleConfigured()) return DEFAULT_FB_SETTINGS;
  const { data } = await adminClient().from("site_settings").select("value").eq("key", "facebook").maybeSingle();
  return { ...DEFAULT_FB_SETTINGS, ...((data?.value as Partial<FacebookSettings>) ?? {}) };
}

export const isPublicSiteUrl = () => /^https:\/\//.test(SITE_URL) && !/localhost|127\.0\.0\.1|\[::1\]/.test(SITE_URL);

type Result = { ok: boolean; message: string; postUrl?: string };

/**
 * Creates or updates the article's publication record (status "pending").
 * Refuses when the article was already shared (duplicate protection).
 */
export async function queueFacebookPublication(
  newsId: number,
  opts: { post_type: "link" | "photo"; message: string; share_after: string | null; requested_by: string },
): Promise<Result> {
  const db = adminClient();
  const { data: existing } = await db.from("facebook_publications").select("status").eq("news_id", newsId).maybeSingle();
  if (existing?.status === "published") return { ok: false, message: "Already shared to Facebook. It will not be posted twice." };
  if (existing?.status === "publishing") return { ok: false, message: "Sharing is already in progress." };
  const row = { news_id: newsId, status: "pending", ...opts, last_error: null };
  const { error } = existing
    ? await db.from("facebook_publications").update(row).eq("news_id", newsId).in("status", ["pending", "failed"])
    : await db.from("facebook_publications").insert(row);
  if (error) return { ok: false, message: error.code === "23505" ? "A share for this article already exists." : "Could not save the Facebook share request." };
  return { ok: true, message: "Queued for Facebook." };
}

/** Posts one article to the connected Page now. Safe to call twice: only one call can claim the record. */
export async function publishToFacebook(newsId: number): Promise<Result> {
  if (!isServiceRoleConfigured()) return { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." };
  const db = adminClient();

  const { data: pub } = await db.from("facebook_publications").select("*").eq("news_id", newsId).maybeSingle();
  if (!pub) return { ok: false, message: "No Facebook share was requested for this article." };
  if (pub.status === "published") return { ok: true, message: "Already shared.", postUrl: pub.fb_post_url ?? undefined };

  // Before the claim, a failure may only touch a record that is waiting (pending/failed): it must never
  // overwrite one that another request is publishing right now. After the claim this request owns it.
  let claimedByUs = false;
  const fail = async (message: string) => {
    let q = db.from("facebook_publications").update({ status: "failed", last_error: message.slice(0, 500) }).eq("id", pub.id);
    if (!claimedByUs) q = q.in("status", ["pending", "failed"]);
    await q;
    return { ok: false, message };
  };
  if (pub.status === "publishing") return { ok: false, message: "Another request is already sharing this article." };

  const { data: n } = await db.from("news").select("id,slug,title,excerpt,image_url,status,published_at").eq("id", newsId).maybeSingle();
  if (!n) return fail("Article not found.");
  const live = (n.status === "published" || n.status === "scheduled") && n.published_at && new Date(n.published_at) <= new Date();
  if (!live) return fail("The article is not live on the website yet. Publish it first.");
  if (!isPublicSiteUrl()) return fail("NEXT_PUBLIC_SITE_URL must be the public https:// website address (Facebook cannot open localhost links).");

  const conn = await getActiveConnectionWithToken();
  if (!conn) return fail("No Facebook Page is connected. Connect one in Settings → Social media.");
  if (conn.status === "invalid") return fail(conn.last_error ?? "The Facebook connection needs to be renewed. Reconnect the Page.");

  // Claim the record: only one request can move it to "publishing" (duplicate-post protection).
  const { data: claimed } = await db
    .from("facebook_publications")
    .update({ status: "publishing", attempts: (pub.attempts ?? 0) + 1, last_attempt_at: new Date().toISOString() })
    .eq("id", pub.id)
    .in("status", ["pending", "failed"])
    .select("id")
    .maybeSingle();
  if (!claimed) return { ok: false, message: "Another request is already sharing this article." };
  claimedByUs = true;

  const link = articleUrl(n);
  const message = pub.message?.trim() || buildFacebookMessage(n, await getFacebookSettings());
  const asPhoto = pub.post_type === "photo" && Boolean(n.image_url);

  // Link post: /feed with `link` (Facebook builds the preview card from the page's Open Graph tags).
  // Photo post: /photos with the image `url`; the caption carries the article link.
  const res = asPhoto
    ? await graph<{ id: string; post_id?: string }>(`${conn.page_id}/photos`, {
        method: "POST",
        token: conn.token,
        params: { url: String(n.image_url), message: message.includes(link) || message.includes(shortArticleUrl(n)) ? message : `${message}\n\n${shortArticleUrl(n)}` },
      })
    : await graph<{ id: string }>(`${conn.page_id}/feed`, { method: "POST", token: conn.token, params: { message, link } });

  if (!res.ok) {
    if (res.error.needsReconnect) await markConnection(conn.id, { status: "invalid", last_error: res.error.message });
    return fail(res.error.message);
  }

  const data = res.data as { id: string; post_id?: string };
  const postId = String(data.post_id || data.id);
  const url = postUrl(postId);
  const now = new Date().toISOString();
  await db
    .from("facebook_publications")
    .update({ status: "published", fb_post_id: postId, fb_post_url: url, last_error: null, link_url: link, image_url: asPhoto ? n.image_url : null, message })
    .eq("id", pub.id);
  // Legacy columns: keep the old dashboard and the webhook's duplicate check informed.
  await db.from("news").update({ fb_post_id: postId, fb_post_url: url }).eq("id", newsId);
  await markConnection(conn.id, { status: "connected", last_published_at: now, last_error: null });
  await db.from("activity_log").insert({
    actor_id: pub.requested_by,
    action: "facebook:published",
    entity_type: "news",
    entity_id: String(newsId),
    summary: n.title.slice(0, 300),
  });
  return { ok: true, message: "Shared to Facebook.", postUrl: url };
}

/** Cron: shares queued articles whose time has come; flags shares that got stuck mid-request. */
export async function processDueFacebookPublications(limit = 10): Promise<{ attempted: number; published: number; stuck: number }> {
  if (!isServiceRoleConfigured()) return { attempted: 0, published: 0, stuck: 0 };
  const db = adminClient();
  const now = new Date().toISOString();

  // A share stuck in "publishing" for 10+ minutes may or may not have reached Facebook: never auto-retry it.
  const { data: stuckRows } = await db
    .from("facebook_publications")
    .update({ status: "failed", last_error: "Sharing was interrupted. Check the Facebook Page; if the post is not there, use Retry." })
    .eq("status", "publishing")
    .lt("last_attempt_at", new Date(Date.now() - 10 * 60_000).toISOString())
    .select("id");

  const { data: due } = await db
    .from("facebook_publications")
    .select("news_id, share_after, news:news!inner(status, published_at)")
    .eq("status", "pending")
    .or(`share_after.is.null,share_after.lte."${now}"`)
    .in("news.status", ["published", "scheduled"])
    .lte("news.published_at", now)
    .order("share_after", { ascending: true, nullsFirst: true })
    .limit(limit);

  let published = 0;
  for (const row of due ?? []) {
    const r = await publishToFacebook(row.news_id as number);
    if (r.ok) published++;
  }
  return { attempted: due?.length ?? 0, published, stuck: stuckRows?.length ?? 0 };
}
