import "server-only";
import { serverEnv, isEmailConfigured } from "@/lib/server-env";

// Transactional email through Resend's HTTP API (https://resend.com). Optional: when RESEND_API_KEY and
// NEWSLETTER_FROM are not set, nothing is sent and the admin panel says so — it never pretends to send.

export { isEmailConfigured };

export type SendResult = { ok: true; id: string } | { ok: false; error: string };

export async function sendEmail(msg: { to: string; subject: string; html: string; text: string; headers?: Record<string, string> }): Promise<SendResult> {
  if (!isEmailConfigured()) return { ok: false, error: "Email provider is not configured." };
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${serverEnv.email.resendKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: serverEnv.email.from, to: [msg.to], subject: msg.subject, html: msg.html, text: msg.text, headers: msg.headers }),
      cache: "no-store",
      signal: AbortSignal.timeout(15_000),
    });
    const data = (await res.json().catch(() => ({}))) as { id?: string; message?: string };
    if (!res.ok || !data.id) return { ok: false, error: data.message ?? `HTTP ${res.status}` };
    return { ok: true, id: data.id };
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : "Network error" };
  }
}
