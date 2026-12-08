import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timedFetch } from "./fetch";
import { SUPABASE_URL } from "@/lib/env";
import { serverEnv } from "@/lib/server-env";

/**
 * Service-role client: bypasses Row Level Security. Server-only.
 * Use it ONLY after the caller's permission has been checked in code (requirePermission),
 * or from trusted server jobs (cron, Facebook callbacks).
 */
let client: SupabaseClient | null = null;
export function adminClient(): SupabaseClient {
  if (!serverEnv.serviceRoleKey || !SUPABASE_URL) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured on the server.");
  }
  client ??= createClient(SUPABASE_URL, serverEnv.serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch },
  });
  return client;
}
