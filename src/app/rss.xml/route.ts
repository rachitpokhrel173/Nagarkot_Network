import { getLatest } from "@/lib/queries";
import { SITE, SITE_URL } from "@/lib/env";
import { excerptOf, newsPath } from "@/lib/format";

const x = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export async function GET() {
  const items = await getLatest(40);
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:media="http://search.yahoo.com/mrss/">
<channel>
<title>${x(SITE.name)}</title><link>${SITE_URL}</link><description>${x(SITE.description)}</description><language>ne</language>
<atom:link href="${SITE_URL}/rss.xml" rel="self" type="application/rss+xml" />
${items
  .map((n) => {
    const url = x(SITE_URL + newsPath(n));
    return `<item><title>${x(n.title)}</title><link>${url}</link><guid isPermaLink="true">${url}</guid>${n.published_at ? `<pubDate>${new Date(n.published_at).toUTCString()}</pubDate>` : ""}${n.category ? `<category>${x(n.category.name)}</category>` : ""}<description>${x(excerptOf(n, 300))}</description>${n.image_url ? `<media:content url="${x(n.image_url)}" medium="image" />` : ""}</item>`;
  })
  .join("\n")}
</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8", "Cache-Control": "public, max-age=300, s-maxage=300" } });
}
