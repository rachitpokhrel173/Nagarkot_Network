import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { randomToken } from "@/lib/crypto";

/**
 * Meta "Deauthorize" / "Data deletion request" callbacks: remove the Facebook access and data we hold
 * for this app-scoped Facebook user. Published articles are untouched (they are not Facebook data).
 * Returns a confirmation code (data deletion) that the person can check at /data-deletion?code=…
 */
export async function removeFacebookUserData(fbUserId: string, kind: "deauthorize" | "data_deletion"): Promise<string> {
  const code = randomToken(12);
  if (!isServiceRoleConfigured()) return code;
  const db = adminClient();
  await db
    .from("facebook_connections")
    .update({
      status: "disconnected",
      is_active: false,
      page_token_encrypted: "",
      fb_user_id: kind === "data_deletion" ? null : fbUserId,
      fb_user_name: kind === "data_deletion" ? null : undefined,
      last_error: kind === "deauthorize" ? "The app was removed from Facebook by the person who connected the Page. Reconnect to keep sharing." : "Facebook data deleted at the user's request.",
    })
    .eq("fb_user_id", fbUserId);
  await db.from("facebook_oauth_pending").delete().eq("fb_user_id", fbUserId);
  await db.from("activity_log").insert({
    actor_id: null,
    action: kind === "data_deletion" ? "facebook:data_deletion" : "facebook:deauthorized",
    entity_type: "facebook_user",
    entity_id: kind === "data_deletion" ? code : null,
    summary: kind === "data_deletion" ? "Facebook data deletion request processed" : "Facebook app removed by user; Page connection disabled",
  });
  return code;
}

export async function deletionRequestExists(code: string): Promise<boolean> {
  if (!isServiceRoleConfigured()) return false;
  const { data } = await adminClient()
    .from("activity_log")
    .select("id")
    .eq("action", "facebook:data_deletion")
    .eq("entity_id", code)
    .maybeSingle();
  return Boolean(data);
}
