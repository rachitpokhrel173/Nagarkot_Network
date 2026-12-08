import "server-only";
import { adminClient } from "@/lib/supabase/admin";
import { decryptSecret } from "@/lib/crypto";
import { isServiceRoleConfigured, metaConfigProblems } from "@/lib/server-env";

/** Safe-to-display connection details. Never contains a token. */
export type ConnectionInfo = {
  id: number;
  page_id: string;
  page_name: string;
  page_picture_url: string | null;
  fb_user_name: string | null;
  granted_scopes: string[];
  status: "connected" | "invalid" | "disconnected";
  connected_at: string;
  last_checked_at: string | null;
  last_published_at: string | null;
  last_error: string | null;
};

const SAFE_COLUMNS =
  "id,page_id,page_name,page_picture_url,fb_user_name,granted_scopes,status,connected_at,last_checked_at,last_published_at,last_error";

/** The active Page connection (display fields only), or null. */
export async function getConnectionInfo(): Promise<ConnectionInfo | null> {
  if (!isServiceRoleConfigured()) return null;
  const { data } = await adminClient().from("facebook_connections").select(SAFE_COLUMNS).eq("is_active", true).maybeSingle();
  return (data as ConnectionInfo | null) ?? null;
}

/** The active connection with its decrypted Page token. Server-side publishing only. */
export async function getActiveConnectionWithToken(): Promise<(ConnectionInfo & { token: string }) | null> {
  if (!isServiceRoleConfigured()) return null;
  const { data } = await adminClient()
    .from("facebook_connections")
    .select(`${SAFE_COLUMNS},page_token_encrypted`)
    .eq("is_active", true)
    .maybeSingle();
  if (!data || data.status === "disconnected" || !data.page_token_encrypted) return null;
  try {
    const { page_token_encrypted, ...info } = data as ConnectionInfo & { page_token_encrypted: string };
    return { ...info, token: decryptSecret(page_token_encrypted) };
  } catch {
    // Wrong/rotated TOKEN_ENCRYPTION_KEY: the stored token can't be used; ask for a reconnect.
    await adminClient()
      .from("facebook_connections")
      .update({ status: "invalid", last_error: "Stored token could not be decrypted (TOKEN_ENCRYPTION_KEY changed?). Reconnect the Page." })
      .eq("id", data.id);
    return null;
  }
}

export async function markConnection(id: number, patch: Partial<Pick<ConnectionInfo, "status" | "last_error" | "last_checked_at" | "last_published_at">>) {
  await adminClient().from("facebook_connections").update(patch).eq("id", id);
}

/** Can this server talk to Facebook at all? (env configured) */
export const facebookSetupProblems = () => metaConfigProblems();
