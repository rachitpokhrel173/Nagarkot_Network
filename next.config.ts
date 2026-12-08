import type { NextConfig } from "next";

const securityHeaders = [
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
