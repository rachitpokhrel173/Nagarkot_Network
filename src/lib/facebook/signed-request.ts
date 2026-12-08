import "server-only";
import { serverEnv } from "@/lib/server-env";
import { hmacSha256, safeEqual } from "@/lib/crypto";

/** Verifies a Meta `signed_request` (deauthorize / data-deletion callbacks). Returns the payload or null. */
export function parseSignedRequest(signed: string | null | undefined): { user_id?: string; algorithm?: string; issued_at?: number } | null {
  if (!signed || !serverEnv.meta.appSecret) return null;
  const [sig, payload] = signed.split(".", 2);
  if (!sig || !payload) return null;
  const expected = hmacSha256(serverEnv.meta.appSecret, payload);
  if (!safeEqual(Buffer.from(sig, "base64url"), expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (String(data.algorithm).toUpperCase() !== "HMAC-SHA256") return null;
    return data;
  } catch {
    return null;
  }
}
