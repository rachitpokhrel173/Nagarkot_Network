"use server";
import { updateTag } from "next/cache";
import { requirePermission } from "@/lib/auth";
import { adminClient } from "@/lib/supabase/admin";
import { isEmailConfigured, sendEmail } from "@/lib/email";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { SITE, SITE_URL } from "@/lib/env";
import { escapeHtml } from "@/lib/content";
import { excerptOf, newsPath } from "@/lib/format";
import { act, dbMessage, logActivity, type ActionResult } from "./util";

// ───────────── Comments ─────────────

export async function moderateComments(ids: number[], status: "approved" | "rejected" | "spam" | "pending"): Promise<ActionResult> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("comments.moderate");
    const list = ids.filter(Number.isSafeInteger).slice(0, 200);
    const { data, error } = await supabase
      .from("comments")
      .update({ status, moderated_by: staff.id, moderated_at: new Date().toISOString() })
      .in("id", list)
      .select("news_id");
    if (error) return { ok: false, message: dbMessage(error) };
    for (const id of new Set((data ?? []).map((r) => r.news_id))) updateTag(`comments-${id}`);
    return { ok: true, message: `${data?.length ?? 0} comment(s) ${status}.` };
  });
}

// Permanent deletion of reader content is for administrators (matches the database policy).
export async function deleteComments(ids: number[]): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("settings.manage");
    const { data, error } = await supabase.from("comments").delete().in("id", ids.slice(0, 200)).select("news_id");
    if (error) return { ok: false, message: dbMessage(error) };
    for (const id of new Set((data ?? []).map((r) => r.news_id))) updateTag(`comments-${id}`);
    return { ok: true, message: `${data?.length ?? 0} deleted.` };
  });
}

/** Deletes every rejected and spam comment (the privacy policy promises they are not kept). */
export async function purgeRejectedComments(): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("settings.manage");
    const { data, error } = await supabase.from("comments").delete().in("status", ["rejected", "spam"]).select("id");
    if (error) return { ok: false, message: dbMessage(error) };
    return { ok: true, message: `${data?.length ?? 0} rejected/spam comments deleted.` };
  });
}

// ───────────── Contact messages ─────────────

export async function setMessageStatus(id: number, status: "new" | "read" | "archived"): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("messages.view");
    const { error } = await supabase.from("contact_messages").update({ status }).eq("id", id);
    return error ? { ok: false, message: dbMessage(error) } : { ok: true, message: "Updated." };
  });
}

export async function deleteMessage(id: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("settings.manage");
    const { error } = await supabase.from("contact_messages").delete().eq("id", id);
    return error ? { ok: false, message: dbMessage(error) } : { ok: true, message: "Deleted." };
  });
}

// ───────────── Newsletter ─────────────

export async function removeSubscriber(id: number): Promise<ActionResult> {
  return act(async () => {
    const { supabase } = await requirePermission("users.manage");
    const { error } = await supabase.from("newsletter_subscribers").delete().eq("id", id);
    return error ? { ok: false, message: dbMessage(error) } : { ok: true, message: "Subscriber removed." };
  });
}

/**
 * Sends a digest of selected live articles to all active subscribers through the configured email
 * provider. Reports real delivery results; does nothing when no provider is configured.
 */
export async function sendNewsletter(subject: string, newsIds: number[]): Promise<ActionResult<{ sent: number; failed: number }>> {
  return act(async () => {
    const { supabase, staff } = await requirePermission("newsletter.send");
    if (!isEmailConfigured()) return { ok: false, message: "No email provider is configured (RESEND_API_KEY and NEWSLETTER_FROM). Nothing was sent." };
    if (!isServiceRoleConfigured()) return { ok: false, message: "Needs SUPABASE_SERVICE_ROLE_KEY." };
    const subj = subject.trim().slice(0, 150);
    if (subj.length < 3) return { ok: false, message: "Write a subject." };
    const ids = newsIds.filter(Number.isSafeInteger).slice(0, 15);
    if (!ids.length) return { ok: false, message: "Choose at least one article." };

    const { data: items } = await supabase
      .from("news")
      .select("id,slug,title,excerpt,content,image_url,published_at,status")
      .in("id", ids)
      .in("status", ["published", "scheduled"])
      .lte("published_at", new Date().toISOString());
    if (!items?.length) return { ok: false, message: "None of the chosen articles is live." };

    const { data: subs } = await adminClient().from("newsletter_subscribers").select("email,unsubscribe_token").eq("is_active", true).limit(5000);
    if (!subs?.length) return { ok: false, message: "There are no active subscribers." };

    const list = items
      .map((n) => {
        const url = `${SITE_URL}${newsPath(n)}`;
        return `<tr><td style="padding:14px 0;border-bottom:1px solid #e3e6eb">
          <a href="${escapeHtml(url)}" style="font-size:18px;font-weight:700;color:#0f1b2d;text-decoration:none">${escapeHtml(n.title)}</a>
          <p style="margin:6px 0 0;color:#5f6b7a;font-size:14px;line-height:1.6">${escapeHtml(excerptOf(n, 200))}</p></td></tr>`;
      })
      .join("");
    const text = items.map((n) => `${n.title}\n${SITE_URL}${newsPath(n)}`).join("\n\n");

    let sent = 0;
    let failed = 0;
    for (const s of subs) {
      const unsub = `${SITE_URL}/newsletter/unsubscribe?token=${s.unsubscribe_token}`;
      const html = `<!doctype html><html lang="ne"><body style="margin:0;background:#f4f5f7;font-family:'Noto Sans Devanagari',Mukta,Arial,sans-serif">
        <table role="presentation" width="100%" style="max-width:600px;margin:0 auto;background:#fff"><tr><td style="padding:24px 28px;border-top:4px solid #c8102e">
        <div style="font-size:24px;font-weight:800;color:#0f1b2d">${escapeHtml(SITE.name)}</div>
        <table role="presentation" width="100%" style="margin-top:12px">${list}</table>
        <p style="margin-top:24px;font-size:12px;color:#5f6b7a">तपाईंले ${escapeHtml(SITE.nameEn)} न्युजलेटरको सदस्यता लिनुभएकाले यो इमेल प्राप्त गर्नुभयो।
        <a href="${escapeHtml(unsub)}" style="color:#5f6b7a">सदस्यता हटाउनुहोस्</a></p></td></tr></table></body></html>`;
      const r = await sendEmail({
        to: s.email,
        subject: subj,
        html,
        text: `${text}\n\nसदस्यता हटाउन: ${unsub}`,
        headers: { "List-Unsubscribe": `<${unsub}>` },
      });
      if (r.ok) sent++;
      else failed++;
    }
    await adminClient().from("newsletter_issues").insert({ subject: subj, news_ids: ids, recipients: subs.length, sent, failed, sent_by: staff.id }).then(() => {}, () => {});
    await logActivity(supabase, "sent", "newsletter", null, `${subj}: ${sent} sent, ${failed} failed`);
    return { ok: failed === 0, message: `${sent} sent${failed ? `, ${failed} failed` : ""}.`, sent, failed };
  });
}
