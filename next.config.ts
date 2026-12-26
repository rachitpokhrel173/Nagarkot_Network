import type { NextConfig } from "next";

// Content Security Policy. Next.js writes small inline bootstrap scripts and the pages are cached
// (Partial Prerendering), so per-request nonces are not possible: inline scripts stay allowed, but no
// script can load from another site, and plugins, <base> hijacking, form posts to other sites and
// framing by other sites are blocked. Article images may come from any https host (editors paste them).
const isDev = process.env.NODE_ENV !== "production";
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "media-src 'self' https:",
  `connect-src 'self' https://*.supabase.co${isDev ? " ws: http://localhost:*" : ""}`,
  "frame-src https://www.youtube-nocookie.com https://www.youtube.com https://www.facebook.com",
  "frame-ancestors 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "manifest-src 'self'",
  "worker-src 'self'",
  // (no upgrade-insecure-requests: HSTS already forces https, and it would break `next start` on http://localhost)
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Self-contained server bundle for cPanel "Setup Node.js App" (see DEPLOY-CPANEL.md)
  output: "standalone",
  images: {
    // Serve files directly: the Vercel image optimizer returns 402 (broken images) once its quota is used up.
    // Uploads are already resized and converted to WebP in /api/admin/media.
    unoptimized: true,
    // News images live in Supabase Storage
    remotePatterns: [{ protocol: "https", hostname: "*.supabase.co", pathname: "/storage/v1/object/public/**" }],
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      { source: "/admin/:path*", headers: [{ key: "Cache-Control", value: "private, no-store" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }] },
    ];
  },
  async redirects() {
    // URLs of the previous static site keep working
    return [
      { source: "/article.html", has: [{ type: "query", key: "id", value: "(?<id>[0-9]+)" }], destination: "/news/:id", permanent: true },
      { source: "/article.html", destination: "/", permanent: true },
      { source: "/index.html", destination: "/", permanent: true },
      { source: "/privacy-policy/index.html", destination: "/privacy-policy", permanent: true },
      { source: "/terms/index.html", destination: "/terms", permanent: true },
      { source: "/data-deletion/index.html", destination: "/data-deletion", permanent: true },
      { source: "/:page(dashboard|all-news|post-news|settings|categories|login).html", destination: "/admin", permanent: false },
      { source: "/SETUP_GUIDE.html", destination: "/", permanent: false },
      { source: "/manifest.json", destination: "/manifest.webmanifest", permanent: true },
      { source: "/:img(networknagarkot-logo-removebg|networknagarkot-logo|title-logo).:ext(png|jpg)", destination: "/logo.png", permanent: true },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
