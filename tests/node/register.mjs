import { register } from "node:module";
register("./hooks.mjs", import.meta.url);
// Same test-only environment as vitest.config.ts (not real secrets).
process.env.TOKEN_ENCRYPTION_KEY ??= Buffer.alloc(32, 7).toString("base64");
process.env.CRON_SECRET ??= "test-cron-secret";
process.env.META_APP_SECRET ??= "test-app-secret";
process.env.NEXT_PUBLIC_SITE_URL ??= "https://nagarkotnetwork.com";
process.env.NEXT_PUBLIC_SUPABASE_URL ??= "https://test.supabase.co";
