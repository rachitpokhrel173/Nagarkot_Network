import "server-only";
import { createHmac } from "node:crypto";
import { serverEnv } from "@/lib/server-env";

// Minimal Graph API client. Every call made with an access token also sends appsecret_proof,
// so a leaked token alone cannot be used against this app (enable "Require App Secret" in the app settings).

const versionPrefix = () => (serverEnv.meta.graphVersion ? `${serverEnv.meta.graphVersion}/` : "");
export const graphBase = () => `https://graph.facebook.com/${versionPrefix()}`;
export const dialogBase = () => `https://www.facebook.com/${versionPrefix()}dialog/oauth`;

export type GraphError = {
  message: string;      // safe to show to staff
  code?: number;
  subcode?: number;
  /** token expired/revoked or permission removed: the Page must be reconnected */
  needsReconnect: boolean;
  /** the request may have reached Facebook (timeout / dropped connection on a POST): check the Page before retrying */
  uncertain?: boolean;
};

export type GraphResult<T> = { ok: true; data: T } | { ok: false; error: GraphError };

const proof = (token: string) => createHmac("sha256", serverEnv.meta.appSecret).update(token).digest("hex");

function friendly(code?: number, subcode?: number, raw?: string): GraphError {
  // https://developers.facebook.com/docs/graph-api/guides/error-handling
  if (code === 190) {
    return { code, subcode, needsReconnect: true, message: "Facebook access has expired or was removed. Reconnect the Page in Settings → Social media." };
  }
  if (code === 10 || code === 200 || (code !== undefined && code >= 200 && code < 300)) {
    return { code, subcode, needsReconnect: true, message: "The app no longer has permission to post on this Page (pages_manage_posts). Reconnect and allow all requested permissions." };
  }
  if (code === 4 || code === 17 || code === 32 || code === 613) {
    return { code, subcode, needsReconnect: false, message: "Facebook rate limit reached. Wait a few minutes and retry." };
  }
  if (code === 368) {
    return { code, subcode, needsReconnect: false, message: "Facebook temporarily blocked this action (policy/spam protection). Try again later." };
  }
  if (code === 1 || code === 2) {
    return { code, subcode, needsReconnect: false, message: "Facebook had a temporary problem. Retry in a moment." };
  }
  return { code, subcode, needsReconnect: false, message: `Facebook error${code ? ` ${code}` : ""}: ${(raw ?? "unknown error").slice(0, 300)}` };
}

export async function graph<T = Record<string, unknown>>(
  path: string,
  opts: { method?: "GET" | "POST" | "DELETE"; token?: string; params?: Record<string, string | undefined> } = {},
): Promise<GraphResult<T>> {
  const params = new URLSearchParams();
  for (const [k, v] of Object.entries(opts.params ?? {})) if (v !== undefined) params.set(k, v);
  if (opts.token) {
    params.set("access_token", opts.token);
    params.set("appsecret_proof", proof(opts.token));
  }
  const method = opts.method ?? "GET";
  const url = graphBase() + path.replace(/^\//, "");
  try {
    const res = await fetch(method === "GET" || method === "DELETE" ? `${url}?${params}` : url, {
      method,
      body: method === "POST" ? params : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(20_000),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data?.error) {
      const e = data?.error ?? {};
      return { ok: false, error: friendly(e.code, e.error_subcode, e.message ?? `HTTP ${res.status}`) };
    }
    return { ok: true, data: data as T };
  } catch (e) {
    const timeout = e instanceof Error && e.name === "TimeoutError";
    const uncertain = method === "POST";
    const base = timeout ? "Facebook did not respond in time." : "Could not reach Facebook.";
    return {
      ok: false,
      error: {
        needsReconnect: false,
        uncertain,
        message: uncertain ? `${base} The post may or may not have been created: check the Page before retrying.` : `${base} Try again.`,
      },
    };
  }
}

export const postUrl = (postId: string) => `https://www.facebook.com/${postId}`;
