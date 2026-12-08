import { getNewsSitemapEntries } from "@/lib/queries";
import { SITE, SITE_URL } from "@/lib/env";
import { newsPath } from "@/lib/format";

const x = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

/** Google News sitemap: articles published in the last 48 hours. */
export async function GET() {
  const items = await getNewsSitemapEntries();
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:news="http://www.google.com/schemas/sitemap-news/0.9">
${items
  .map(
    (n) => `<url><loc>${x(SITE_URL + newsPath(n))}</loc><news:news><news:publication><news:name>${x(SITE.nameEn)}</news:name><news:language>ne</news:language></news:publication><news:publication_date>${new Date(n.published_at).toISOString()}</news:publication_date><news:title>${x(n.title)}</news:title></news:news></url>`,
  )
  .join("\n")}
</urlset>`;
  return new Response(xml, { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
