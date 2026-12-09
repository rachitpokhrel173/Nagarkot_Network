"use server";
import { updateTag } from "next/cache";
import { publicClient } from "@/lib/supabase/public";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { checkFormToken, formToken, visitorHash } from "@/lib/request";
import { commentSchema, contactSchema, firstError } from "@/lib/validation";

export type PublicFormState = { ok: boolean; message: string } | null;

/** Issued to public forms on mount; submissions must carry it (bots that post directly don't). */
export async function issueFormToken(): Promise<string> {
  return formToken();
}

const looksLikeBot = (form: FormData) => Boolean(String(form.get("website") ?? "")) || !checkFormToken(String(form.get("ft") ?? ""));

export async function subscribe(_prev: PublicFormState, form: FormData): Promise<PublicFormState> {
  if (String(form.get("website") ?? "")) return { ok: true, message: "धन्यवाद!" }; // honeypot: let bots think it worked
  if (!checkFormToken(String(form.get("ft") ?? ""), 1500)) return { ok: false, message: "कृपया पृष्ठ रिफ्रेस गरी फेरि प्रयास गर्नुहोस्।" };
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) {
    return { ok: false, message: "कृपया सही इमेल लेख्नुहोस्।" };
  }
  // At most 5 sign-ups per visitor per hour (stops list flooding). Fails open if the limiter is unavailable.
  if (isServiceRoleConfigured()) {
    const { data: allowed, error: rlError } = await adminClient().rpc("rate_limit_hit", { p_key: `newsletter:${await visitorHash()}`, p_max: 5, p_window: "1 hour" });
    if (!rlError && allowed === false) return { ok: false, message: "धेरै पटक प्रयास गरियो। केही समयपछि प्रयास गर्नुहोस्।" };
  }
  const db = publicClient();
  if (!db) return { ok: false, message: "अहिले सम्भव भएन।" };
  const { error } = await db.from("newsletter_subscribers").insert({ email });
  if (!error) return { ok: true, message: "सफलतापूर्वक सदस्यता लिइयो। धन्यवाद!" };
  if (error.code === "23505") return { ok: true, message: "तपाईं पहिले नै सदस्य हुनुहुन्छ।" };
  return { ok: false, message: "त्रुटि भयो, पुन: प्रयास गर्नुहोस्।" };
}

export async function sendContact(_prev: PublicFormState, form: FormData): Promise<PublicFormState> {
  if (looksLikeBot(form)) return { ok: false, message: "कृपया पृष्ठ रिफ्रेस गरी फेरि पठाउनुहोस्।" };
  const parsed = contactSchema.safeParse({
    name: form.get("name"),
    email: form.get("email"),
    phone: form.get("phone") ?? undefined,
    subject: form.get("subject"),
    message: form.get("message"),
  });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  if (!isServiceRoleConfigured()) return { ok: false, message: "सन्देश अहिले पठाउन सकिएन। कृपया इमेल गर्नुहोस्।" };
  const v = parsed.data;
  const { data, error } = await adminClient().rpc("submit_contact", {
    p_name: v.name, p_email: v.email, p_phone: v.phone ?? null, p_subject: v.subject, p_message: v.message, p_ip_hash: await visitorHash(),
  });
  if (error) return { ok: false, message: "सन्देश पठाउन सकिएन। कृपया केही बेरपछि प्रयास गर्नुहोस्।" };
  if (data === "rate_limited") return { ok: false, message: "धेरै सन्देश पठाइयो। केही समयपछि प्रयास गर्नुहोस्।" };
  return { ok: true, message: "धन्यवाद! तपाईंको सन्देश हामीलाई प्राप्त भयो।" };
}

export async function postComment(_prev: PublicFormState, form: FormData): Promise<PublicFormState> {
  if (looksLikeBot(form)) return { ok: false, message: "कृपया पृष्ठ रिफ्रेस गरी फेरि पठाउनुहोस्।" };
  const parsed = commentSchema.safeParse({ news_id: form.get("news_id"), name: form.get("name"), body: form.get("body") });
  if (!parsed.success) return { ok: false, message: firstError(parsed.error) };
  if (!isServiceRoleConfigured()) return { ok: false, message: "प्रतिक्रिया अहिले पठाउन सकिएन।" };
  const v = parsed.data;
  if (/https?:\/\/|www\./i.test(v.body) && (v.body.match(/https?:\/\//gi)?.length ?? 0) > 2) {
    return { ok: false, message: "धेरै लिङ्क भएका प्रतिक्रिया स्वीकार गरिँदैन।" };
  }
  const { data, error } = await adminClient().rpc("submit_comment", {
    p_news_id: v.news_id, p_name: v.name, p_body: v.body, p_ip_hash: await visitorHash(),
  });
  if (error) return { ok: false, message: "प्रतिक्रिया पठाउन सकिएन।" };
  if (data === "closed") return { ok: false, message: "यस समाचारमा प्रतिक्रिया बन्द छ।" };
  if (data === "rate_limited") return { ok: false, message: "धेरै प्रतिक्रिया पठाइयो। केही समयपछि प्रयास गर्नुहोस्।" };
  updateTag(`comments-${v.news_id}`);
  return { ok: true, message: "धन्यवाद! सम्पादकको स्वीकृतिपछि तपाईंको प्रतिक्रिया देखिनेछ।" };
}
