import "server-only";
import { PermissionError } from "@/lib/auth";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ActionResult<T = object> = ({ ok: true; message: string } & T) | { ok: false; message: string; code?: string };

/** Turns database errors into messages staff can act on, without leaking internals. */
export function dbMessage(error: { code?: string; message?: string } | null | undefined, fallback = "Could not save. Please try again."): string {
  if (!error) return fallback;
  if (error.code === "23505") return "That already exists (duplicate). Use a different value.";
  if (error.code === "23503") return "This item is still in use, so it can't be removed.";
  if (error.code === "42501" || /row-level security|permission/i.test(error.message ?? "")) return "You don't have permission to do this.";
  if (error.code === "P0001" && error.message) return error.message; // our own trigger messages are written for people
  return fallback;
}

/** Runs an action body; permission failures and unexpected errors become safe results. */
export async function act<R extends { ok: boolean; message: string }>(fn: () => Promise<R>): Promise<R | { ok: false; message: string; code?: string }> {
  try {
    return await fn();
  } catch (e) {
    // redirect()/notFound() must propagate
    if (e && typeof e === "object" && "digest" in e && String((e as { digest?: unknown }).digest).startsWith("NEXT_")) throw e;
    if (e instanceof PermissionError) return { ok: false, message: e.message, code: "forbidden" };
    console.error("[admin action]", e instanceof Error ? e.message : e);
    return { ok: false, message: "Something went wrong. Please try again." };
  }
}

/** Audit trail entry (only staff can write; failures never block the action). */
export async function logActivity(db: SupabaseClient, action: string, entityType: string, entityId: string | number | null, summary: string) {
  await db
    .rpc("log_activity", { p_action: action, p_entity_type: entityType, p_entity_id: entityId === null ? null : String(entityId), p_summary: summary })
    .then(() => {}, () => {});
}
