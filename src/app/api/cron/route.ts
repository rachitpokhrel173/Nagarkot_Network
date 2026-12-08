import { revalidateTag } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured, serverEnv } from "@/lib/server-env";
import { safeEqual } from "@/lib/crypto";
import { processDueFacebookPublications } from "@/lib/facebook/publish";

/**
 * Server-side scheduler. Call every 1–5 minutes with `Authorization: Bearer <CRON_SECRET>`
 * (Vercel Cron, Supabase pg_cron + pg_net, or any external cron service — see README).
 *  1. Scheduled articles whose time has come are marked "published" and the site cache refreshed.
 *  2. Queued Facebook shares that are due are posted.
 */
export async function GET(request: Request) {
  const auth = request.headers.get("authorization") ?? "";
  if (!serverEnv.cronSecret || !safeEqual(auth, `Bearer ${serverEnv.cronSecret}`)) return new Response("Unauthorized", { status: 401 });
  if (!isServiceRoleConfigured()) return Response.json({ error: "SUPABASE_SERVICE_ROLE_KEY missing" }, { status: 500 });

  const { data: published, error } = await adminClient().rpc("publish_due_articles");
  if (error) console.error("[cron] publish_due_articles failed:", error.message);
  const ids = (published ?? []) as unknown[];
  if (ids.length) revalidateTag("news", { expire: 0 });

  const facebook = await processDueFacebookPublications();
  if (facebook.published) revalidateTag("news", "max");
  return Response.json({ ok: true, published: ids.length, facebook });
}

export const POST = GET;
