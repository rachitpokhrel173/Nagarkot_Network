import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
      // "server-only" throws outside React Server Components; tests run server code directly.
      "server-only": fileURLToPath(new URL("./tests/server-only-stub.ts", import.meta.url)),
    },
  },
  test: {
    include: ["tests/**/*.test.ts"],
    environment: "node",
    env: {
      // Test-only values (not real secrets).
      TOKEN_ENCRYPTION_KEY: Buffer.alloc(32, 7).toString("base64"),
      CRON_SECRET: "test-cron-secret",
      META_APP_SECRET: "test-app-secret",
      NEXT_PUBLIC_SITE_URL: "https://nagarkotnetwork.com",
      NEXT_PUBLIC_SUPABASE_URL: "https://test.supabase.co",
    },
  },
});
