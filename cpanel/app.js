// Startup file for cPanel "Setup Node.js App" (Phusion Passenger).
// Loads the private settings from .env (kept outside public_html), then starts the Next.js server.
const path = require("path");
const dns = require("dns");
const net = require("net");
process.chdir(__dirname);
try { process.loadEnvFile(path.join(__dirname, ".env")); } catch (e) { console.error("Could not read .env:", e.message); }
process.env.NODE_ENV = "production";

// Shared hosts often have broken IPv6 routes, which make outgoing requests hang. Prefer IPv4.
dns.setDefaultResultOrder("ipv4first");
if (net.setDefaultAutoSelectFamily) net.setDefaultAutoSelectFamily(true);

// One-time connection check, written to the app log (stderr.log) to help diagnose hosting problems.
(async () => {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!base) return console.error("[startup] NEXT_PUBLIC_SUPABASE_URL is not set");
  const host = new URL(base).host;
  dns.lookup(host, { all: true }, (err, addrs) => console.error("[startup] DNS", host, err ? err.code : addrs.map((a) => a.address).join(", ")));
  for (const p of ["/auth/v1/health", "/rest/v1/"]) {
    const t = Date.now();
    try {
      const r = await fetch(base + p, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "" }, signal: AbortSignal.timeout(10000) });
      console.error(`[startup] Supabase ${p} -> HTTP ${r.status} in ${Date.now() - t}ms (node ${process.version})`);
    } catch (e) {
      console.error(`[startup] Supabase ${p} FAILED after ${Date.now() - t}ms: ${e.name} ${e.cause ? e.cause.code || e.cause.message : e.message} (node ${process.version})`);
    }
  }
})();

require("./server.js");
