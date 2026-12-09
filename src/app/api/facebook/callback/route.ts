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
 *
 * Every failure ends in a redirect to the settings page with a reason, never an HTTP 500. Unexpected
 * errors are logged with the step they happened in (no codes, tokens or secrets), so the cause shows
 * up in the hosting logs as "[facebook callback] step=…".
 */
export async function GET(request: NextRequest) {
  const back = (q: string) => NextResponse.redirect(new URL(`${SETTINGS}?${q}`, request.url));
  let step = "start";
  try {
    const p = request.nextUrl.searchParams;
    const jar = await cookies();
    const saved = jar.get(STATE_COOKIE)?.value ?? "";
    jar.delete({ name: STATE_COOKIE, path: "/api/facebook" });

    step = "session";
    const { staff } = await currentStaff();
    if (!staff) return NextResponse.redirect(new URL("/admin/login", request.url));
    if (staff.mustChangePassword) return NextResponse.redirect(new URL("/admin/profile?first=1", request.url));
    if (!can(staff.role, "integrations.manage")) return back("fb=forbidden");
    if (metaConfigProblems().length) return back("fb=config");

    step = "state";
    const [savedState, savedUser] = saved.split(".");
    const state = p.get("state") ?? "";
    if (!savedState || !state || savedUser !== staff.id || !safeEqual(savedState, state)) return back("fb=state");

    if (p.get("error")) return back(p.get("error_reason") === "user_denied" ? "fb=denied" : "fb=error");
    const code = p.get("code");
    if (!code || code.length > 2000) return back("fb=error");

    step = "exchange";
    const token = await exchangeCodeForToken(code);
    if (!token.ok) return back(`fb=error&msg=${encodeURIComponent(token.error.message.slice(0, 200))}`);

    step = "pages";
    const info = await fetchUserAndPages(token.data.access_token);
    if (!info.ok) return back(`fb=error&msg=${encodeURIComponent(info.error.message.slice(0, 200))}`);
    if (!info.data.pages.length) return back("fb=nopages");

    step = "encrypt";
    const sealed = encryptSecret(JSON.stringify(info.data.pages));

    step = "store";
    const db = adminClient();
    await db.from("facebook_oauth_pending").delete().eq("user_id", staff.id);
    const { data, error } = await db
      .from("facebook_oauth_pending")
      .insert({
        user_id: staff.id,
        fb_user_id: info.data.user.id,
        fb_user_name: info.data.user.name ?? null,
        pages_encrypted: sealed,
        granted_scopes: info.data.granted,
      })
      .select("id")
      .single();
    if (error || !data) {
      console.error(`[facebook callback] step=store db_error=${error?.code ?? "none"}`);
      return back(`fb=error&msg=${encodeURIComponent("Could not save the Facebook response. Check that the database migrations have been run.")}`);
    }
    return back(`pending=${data.id}`);
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_")) throw e;
    // Name and message only: never the request URL (it carries the one-time code).
    console.error(`[facebook callback] step=${step} ${e instanceof Error ? `${e.name}: ${e.message}` : "unknown error"}`);
    return back(`fb=error&msg=${encodeURIComponent(`Unexpected server error during "${step}". The details are in the server log.`)}`);
  }
}
