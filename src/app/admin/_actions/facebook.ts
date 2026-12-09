"use server";
import { updateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { graph } from "@/lib/facebook/graph";
import { REQUIRED_SCOPES, canPublishTo, type ManagedPage } from "@/lib/facebook/oauth";
import { getActiveConnectionWithToken, markConnection } from "@/lib/facebook/connection";
import { buildFacebookMessage, getFacebookSettings, publishToFacebook, queueFacebookPublication, type FacebookSettings } from "@/lib/facebook/publish";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { firstError, shareOptionsSchema } from "@/lib/validation";
import { act, logActivity, type ActionResult } from "./util";

function needService(): ActionResult | null {
  return isServiceRoleConfigured() ? null : { ok: false, message: "SUPABASE_SERVICE_ROLE_KEY is not configured on the server." };
}

/** Step 2 of connecting: the admin picks one of the Pages returned by Facebook Login. */
export async function selectFacebookPage(pendingId: string, pageId: string): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("integrations.manage");
    const missing = needService();
    if (missing) return missing;
    const db = adminClient();
    const { data: pending } = await db.from("facebook_oauth_pending").select("*").eq("id", pendingId).eq("user_id", staff.id).maybeSingle();
    if (!pending || new Date(pending.expires_at) < new Date()) return { ok: false, message: "This connection attempt expired. Click “Connect Facebook Page” again." };

    let pages: ManagedPage[] = [];
    try {
      pages = JSON.parse(decryptSecret(pending.pages_encrypted));
    } catch {
      return { ok: false, message: "Could not read the Facebook response. Connect again." };
    }
    const page = pages.find((p) => p.id === pageId);
    if (!page) return { ok: false, message: "That Page was not in the list Facebook returned." };
    if (!canPublishTo(page)) return { ok: false, message: "Your Facebook role on this Page does not allow creating posts." };

    // Verify the token works before saving it
    const check = await graph<{ id: string; name: string }>(page.id, { token: page.token, params: { fields: "id,name" } });
    if (!check.ok) return { ok: false, message: check.error.message };

    await db.from("facebook_connections").update({ is_active: false, status: "disconnected", page_token_encrypted: "" }).eq("is_active", true);
    const { error } = await db.from("facebook_connections").insert({
      page_id: page.id,
      page_name: check.data.name || page.name,
      page_picture_url: page.picture,
      fb_user_id: pending.fb_user_id,
      fb_user_name: pending.fb_user_name,
      page_token_encrypted: encryptSecret(page.token),
      granted_scopes: pending.granted_scopes,
      status: "connected",
      is_active: true,
      connected_by: staff.id,
      last_checked_at: new Date().toISOString(),
    });
    await db.from("facebook_oauth_pending").delete().eq("user_id", staff.id);
    if (error) return { ok: false, message: "Could not save the connection." };
    await logActivity(supabase, "facebook:connected", "facebook", page.id, `Connected Page “${page.name}”`);
    return { ok: true, message: `Connected to “${page.name}”.` };
  });
}

export async function cancelFacebookConnect(): Promise<ActionResult> {
  return act(async () => {
    const { staff } = await requirePermission("integrations.manage");
    if (isServiceRoleConfigured()) await adminClient().from("facebook_oauth_pending").delete().eq("user_id", staff.id);
    return { ok: true, message: "Cancelled." };
  });
}

/** Disconnect: the stored token is erased (not just hidden). Publication history is kept. */
export async function disconnectFacebook(): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("integrations.manage");
    const missing = needService();
    if (missing) return missing;
    const { data } = await adminClient()
      .from("facebook_connections")
      .update({ is_active: false, status: "disconnected", page_token_encrypted: "", last_error: null })
      .eq("is_active", true)
      .select("page_name");
    await logActivity(supabase, "facebook:disconnected", "facebook", null, `Disconnected ${data?.[0]?.page_name ?? "Page"}`);
    return { ok: true, message: "Facebook Page disconnected and its access token deleted. To also revoke the app on Facebook: Facebook → Settings → Business integrations." };
  });
}

/** Checks the stored Page token against the Graph API (read-only; posts nothing). */
export async function testFacebookConnection(): Promise<ActionResult> {
  return act(async () => {
    await requirePermission("facebook.publish");
    const missing = needService();
    if (missing) return missing;
    const conn = await getActiveConnectionWithToken();
    if (!conn) return { ok: false, message: "No Facebook Page is connected." };
    const r = await graph<{ id: string; name: string; link?: string }>(conn.page_id, { token: conn.token, params: { fields: "id,name,link" } });
    const now = new Date().toISOString();
    if (!r.ok) {
      await markConnection(conn.id, { status: r.error.needsReconnect ? "invalid" : conn.status, last_error: r.error.message, last_checked_at: now });
      return { ok: false, message: r.error.message };
    }
    const missingScopes = REQUIRED_SCOPES.filter((s) => conn.granted_scopes.length && !conn.granted_scopes.includes(s));
    await markConnection(conn.id, { status: "connected", last_error: null, last_checked_at: now });
    return {
      ok: true,
      message: `Connection works: Page “${r.data.name}”.${missingScopes.length ? ` Missing permissions: ${missingScopes.join(", ")}.` : ""}`,
    };
  });
}

/** Share (or re-queue) an existing live article from the list / Facebook log. */
export async function shareToFacebook(newsId: number, rawOpts?: { post_type?: "link" | "photo"; message?: string; when?: "now" | "later"; later_at?: string | null }): Promise<ActionResult<{ url?: string }>> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("facebook.publish");
    const missing = needService();
    if (missing) return missing;
    if (!Number.isSafeInteger(newsId)) return { ok: false, message: "Article not found." };
    const parsed = shareOptionsSchema.safeParse(rawOpts);
    if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
    const opts = parsed.data;
    const { data: n } = await supabase.from("news").select("id,slug,title,excerpt,image_url,status,published_at").eq("id", newsId).maybeSingle();
    if (!n) return { ok: false, message: "Article not found." };
    const settings = await getFacebookSettings();
    const later = opts?.when === "later" && opts.later_at ? opts.later_at : null;
    const q = await queueFacebookPublication(newsId, {
      post_type: opts?.post_type ?? (n.image_url ? settings.default_post_type : "link"),
      message: opts?.message?.trim() || buildFacebookMessage(n, settings),
      share_after: later ?? (n.published_at && new Date(n.published_at) > new Date() ? n.published_at : null),
      requested_by: staff.id,
    });
    if (!q.ok) return q;
    const live = (n.status === "published" || n.status === "scheduled") && n.published_at && new Date(n.published_at) <= new Date();
    updateTag("news");
    if (!live || later) return { ok: true, message: "Queued: it will be shared automatically when due." };
    const r = await publishToFacebook(newsId);
    return r.ok ? { ok: true, message: r.message, url: r.postUrl } : { ok: false, message: r.message };
  });
}

export async function retryFacebook(newsId: number): Promise<ActionResult<{ url?: string }>> {
  return act(async () => {
    await requirePermission("facebook.publish");
    const missing = needService();
    if (missing) return missing;
    const { data: pub } = await adminClient().from("facebook_publications").select("status").eq("news_id", newsId).maybeSingle();
    if (!pub) return { ok: false, message: "Nothing to retry." };
    if (pub.status !== "failed" && pub.status !== "pending") return { ok: false, message: `Can't retry a share that is ${pub.status}.` };
    const r = await publishToFacebook(newsId);
    return r.ok ? { ok: true, message: r.message, url: r.postUrl } : { ok: false, message: r.message };
  });
}

export async function cancelFacebookShare(newsId: number): Promise<ActionResult> {
  return act(async () => {
    await requirePermission("facebook.publish");
    const missing = needService();
    if (missing) return missing;
    const { error } = await adminClient().from("facebook_publications").delete().eq("news_id", newsId).in("status", ["pending", "failed"]);
    return error ? { ok: false, message: "Could not cancel." } : { ok: true, message: "Facebook share cancelled." };
  });
}

/** Default caption text and hashtags */
export async function saveFacebookSettings(s: FacebookSettings): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("settings.manage");
    const value: FacebookSettings = {
      hashtags: String(s.hashtags ?? "").slice(0, 300),
      intro: String(s.intro ?? "").slice(0, 500),
      default_post_type: s.default_post_type === "photo" ? "photo" : "link",
    };
    const { error } = await supabase.from("site_settings").upsert({ key: "facebook", value, updated_by: staff.id, updated_at: new Date().toISOString() });
    if (error) return { ok: false, message: "Could not save settings." };
    return { ok: true, message: "Facebook settings saved." };
  });
}
