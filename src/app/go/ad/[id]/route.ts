import { publicClient } from "@/lib/supabase/public";
import { SITE_URL } from "@/lib/env";

/** Counts an ad click (aggregate only), then sends the visitor to the advertiser. Only https targets. */
export async function GET(_req: Request, ctx: RouteContext<"/go/ad/[id]">) {
  const id = Number((await ctx.params).id);
  const db = publicClient();
  if (!db || !Number.isSafeInteger(id)) return Response.redirect(SITE_URL, 302);
  const { data } = await db.from("ads").select("link_url").eq("id", id).maybeSingle();
  const target = data?.link_url;
  if (!target || !/^https:\/\//.test(target)) return Response.redirect(SITE_URL, 302);
  await db.rpc("ad_event", { p_id: id, p_kind: "click" });
  return new Response(null, { status: 302, headers: { Location: target, "Cache-Control": "no-store", "Referrer-Policy": "origin" } });
}
