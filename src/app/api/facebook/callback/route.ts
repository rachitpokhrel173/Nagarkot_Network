import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { currentStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { encryptSecret, safeEqual } from "@/lib/crypto";
import { adminClient } from "@/lib/supabase/admin";
import { exchangeCodeForToken, fetchUserAndPages } from "@/lib/facebook/oauth";
import { metaConfigProblems } from "@/lib/server-env";

const STATE_COOKIE = "nn_fb_oauth_state";
const SETTINGS = "/admin/settings/social-media";

/**
 * Step 2: Facebook redirects back here (META_REDIRECT_URI). We verify the state, exchange the code
 * on the server, and keep the list of manageable Pages (with their tokens) encrypted for 15 minutes
 * while the administrator chooses one. No token ever reaches the browser.
 */
export async function GET(request: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`${SETTINGS}?${q}`, request.url));
  const p = request.nextUrl.searchParams;
  const jar = await cookies();
  const saved = jar.get(STATE_COOKIE)?.value ?? "";
  jar.delete({ name: STATE_COOKIE, path: "/api/facebook" });

  const { staff } = await currentStaff();
  if (!staff) return NextResponse.redirect(new URL("/admin/login", request.url));
  if (staff.mustChangePassword) return NextResponse.redirect(new URL("/admin/profile?first=1", request.url));
  if (!can(staff.role, "integrations.manage")) return back("fb=forbidden");
  if (metaConfigProblems().length) return back("fb=config");

  const [savedState, savedUser] = saved.split(".");
  const state = p.get("state") ?? "";
  if (!savedState || !state || savedUser !== staff.id || !safeEqual(savedState, state)) return back("fb=state");

  if (p.get("error")) return back(p.get("error_reason") === "user_denied" ? "fb=denied" : "fb=error");
  const code = p.get("code");
  if (!code || code.length > 2000) return back("fb=error");

  const token = await exchangeCodeForToken(code);
  if (!token.ok) return back(`fb=error&msg=${encodeURIComponent(token.error.message.slice(0, 200))}`);
  const info = await fetchUserAndPages(token.data.access_token);
  if (!info.ok) return back(`fb=error&msg=${encodeURIComponent(info.error.message.slice(0, 200))}`);
  if (!info.data.pages.length) return back("fb=nopages");

  const db = adminClient();
  await db.from("facebook_oauth_pending").delete().eq("user_id", staff.id);
  const { data, error } = await db
    .from("facebook_oauth_pending")
    .insert({
      user_id: staff.id,
      fb_user_id: info.data.user.id,
      fb_user_name: info.data.user.name,
      pages_encrypted: encryptSecret(JSON.stringify(info.data.pages)),
      granted_scopes: info.data.granted,
    })
    .select("id")
    .single();
  if (error || !data) return back("fb=error");
  return back(`pending=${data.id}`);
}
