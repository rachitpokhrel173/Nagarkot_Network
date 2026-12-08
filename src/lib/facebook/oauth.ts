import "server-only";
import { serverEnv } from "@/lib/server-env";
import { dialogBase, graph } from "./graph";

/** Permissions this integration needs, and nothing more. */
export const REQUIRED_SCOPES = ["pages_show_list", "pages_manage_posts", "pages_read_engagement"] as const;

/**
 * Facebook Login for Business: the permissions come from the configuration (config_id) you created
 * in the Meta dashboard, so no `scope` parameter is sent.
 */
export function loginDialogUrl(state: string) {
  const m = serverEnv.meta;
  const p = new URLSearchParams({
    client_id: m.appId,
    redirect_uri: m.redirectUri,
    state,
    config_id: m.configId,
    response_type: "code",
    override_default_response_type: "true",
  });
  return `${dialogBase()}?${p}`;
}

export async function exchangeCodeForToken(code: string) {
  const m = serverEnv.meta;
  const short = await graph<{ access_token: string }>("oauth/access_token", {
    params: { client_id: m.appId, client_secret: m.appSecret, redirect_uri: m.redirectUri, code },
  });
  if (!short.ok) return short;
  // Long-lived user token → Page tokens derived from it do not expire (until revoked or password change).
  const long = await graph<{ access_token: string }>("oauth/access_token", {
    params: { grant_type: "fb_exchange_token", client_id: m.appId, client_secret: m.appSecret, fb_exchange_token: short.data.access_token },
  });
  return long.ok ? long : short;
}

export type ManagedPage = { id: string; name: string; token: string; picture: string | null; tasks: string[] };

export async function fetchUserAndPages(userToken: string) {
  const me = await graph<{ id: string; name: string }>("me", { token: userToken, params: { fields: "id,name" } });
  if (!me.ok) return me;

  const perms = await graph<{ data: { permission: string; status: string }[] }>("me/permissions", { token: userToken });
  const granted = perms.ok ? perms.data.data.filter((p) => p.status === "granted").map((p) => p.permission) : [];

  const pages: ManagedPage[] = [];
  let after: string | undefined;
  for (let i = 0; i < 10; i++) {
    const r = await graph<{
      data: { id: string; name: string; access_token?: string; tasks?: string[]; picture?: { data?: { url?: string } } }[];
      paging?: { cursors?: { after?: string }; next?: string };
    }>("me/accounts", { token: userToken, params: { fields: "id,name,access_token,tasks,picture{url}", limit: "100", after } });
    if (!r.ok) return r;
    for (const p of r.data.data) {
      if (!p.access_token) continue;
      pages.push({ id: p.id, name: p.name, token: p.access_token, picture: p.picture?.data?.url ?? null, tasks: p.tasks ?? [] });
    }
    after = r.data.paging?.next ? r.data.paging.cursors?.after : undefined;
    if (!after) break;
  }
  return { ok: true as const, data: { user: me.data, pages, granted } };
}

/** Pages the person can actually publish to (needs the CREATE_CONTENT task) */
export const canPublishTo = (p: ManagedPage) => p.tasks.length === 0 || p.tasks.includes("CREATE_CONTENT");
