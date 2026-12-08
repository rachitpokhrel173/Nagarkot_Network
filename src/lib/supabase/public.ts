import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { timedFetch } from "./fetch";
import { SUPABASE_ANON_KEY, SUPABASE_URL, isSupabaseConfigured } from "@/lib/env";

/**
 * Cookie-less client for public, cacheable reads (sees only what visitors may see).
 * Returns null when env vars are missing so the site still builds.
 */
let client: SupabaseClient | null = null;
export function publicClient(): SupabaseClient | null {
  if (!isSupabaseConfigured) return null;
  client ??= createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: timedFetch },
  });
  return client;
}
