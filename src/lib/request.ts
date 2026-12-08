import "server-only";
import { createHash, createHmac } from "node:crypto";
import { headers } from "next/headers";
import { serverEnv } from "@/lib/server-env";
import { safeEqual } from "@/lib/crypto";

/**
 * A daily-rotating, salted hash of the visitor's IP. Used only for rate limiting public forms:
 * the raw IP is never stored, and the hash cannot be linked across days.
 */
export async function visitorHash(): Promise<string> {
  const h = await headers();
  const ip = (h.get("x-forwarded-for")?.split(",")[0] || h.get("x-real-ip") || "unknown").trim();
  const day = new Date().toISOString().slice(0, 10);
  const salt = serverEnv.formSecret || "nagarkot";
  return createHash("sha256").update(`${salt}|${day}|${ip}`).digest("base64url").slice(0, 32);
}

// Form timing token: a signed timestamp rendered into public forms. Submissions faster than a
// person could type (bots) or older than a day are rejected. Not a secret, just tamper-proof.
const sign = (t: string) => createHmac("sha256", serverEnv.formSecret || "nagarkot").update(t).digest("base64url").slice(0, 22);

export function formToken(now = Date.now()): string {
  const t = String(now);
  return `${t}.${sign(t)}`;
}

export function checkFormToken(token: string | null | undefined, minMs = 3000): boolean {
  const [t, sig] = String(token ?? "").split(".");
  if (!t || !sig || !safeEqual(sig, sign(t))) return false;
  const age = Date.now() - Number(t);
  return age >= minMs && age < 864e5;
}
