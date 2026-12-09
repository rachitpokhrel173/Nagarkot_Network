import "server-only";

/** Server-only secrets. Never import this file from a Client Component. */
export const serverEnv = {
  serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY ?? "",
  tokenKey: process.env.TOKEN_ENCRYPTION_KEY ?? "",
  cronSecret: process.env.CRON_SECRET ?? "",
  /** Signs public form tokens and salts visitor hashes. Any long random string. */
  formSecret: process.env.FORM_SECRET ?? process.env.CRON_SECRET ?? "",
  email: {
    resendKey: process.env.RESEND_API_KEY ?? "",
    from: process.env.NEWSLETTER_FROM ?? "", // e.g. "Nagarkot Network <news@nagarkotnetwork.com>" (verified domain)
  },
  meta: {
    appId: process.env.META_APP_ID ?? "",
    appSecret: process.env.META_APP_SECRET ?? "",
    configId: process.env.META_LOGIN_CONFIGURATION_ID ?? "",
    redirectUri: process.env.META_REDIRECT_URI ?? "",
    // e.g. "v24.0". Empty = Meta uses the version set in your app dashboard (never an outdated hard-coded one).
    graphVersion: (process.env.FACEBOOK_GRAPH_API_VERSION ?? "").trim().replace(/^\/|\/$/g, ""),
  },
};

export const isEmailConfigured = () => Boolean(serverEnv.email.resendKey && serverEnv.email.from);

export const isServiceRoleConfigured = () => Boolean(serverEnv.serviceRoleKey);

export function metaConfigProblems(): string[] {
  const m = serverEnv.meta;
  const missing: string[] = [];
  if (!m.appId) missing.push("META_APP_ID");
  if (!m.appSecret) missing.push("META_APP_SECRET");
  if (!m.configId) missing.push("META_LOGIN_CONFIGURATION_ID");
  if (!m.redirectUri) missing.push("META_REDIRECT_URI");
  if (!serverEnv.tokenKey) missing.push("TOKEN_ENCRYPTION_KEY");
  else if (!isValidTokenKey(serverEnv.tokenKey)) missing.push("TOKEN_ENCRYPTION_KEY (must be 32 random bytes, base64-encoded: 44 characters)");
  if (!serverEnv.serviceRoleKey) missing.push("SUPABASE_SERVICE_ROLE_KEY");
  if (m.redirectUri && !/^https:\/\/[^/]+\/api\/facebook\/callback$/.test(m.redirectUri)) missing.push("META_REDIRECT_URI (must be https://<your-domain>/api/facebook/callback)");
  if (m.graphVersion && !/^v\d+\.\d+$/.test(m.graphVersion)) missing.push("FACEBOOK_GRAPH_API_VERSION (format v24.0)");
  return missing;
}

/** A usable AES-256 key: valid base64 that decodes to exactly 32 bytes. */
export function isValidTokenKey(k: string): boolean {
  const s = k.trim();
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(s)) return false;
  return Buffer.from(s, "base64").length === 32;
}
