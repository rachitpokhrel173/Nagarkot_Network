import type { MetadataRoute } from "next";
import { getCategories, getSitemapEntries, getTags, getTeam } from "@/lib/queries";
import { SITE_URL } from "@/lib/env";
import { authorPath, categoryPath, newsPath, tagPath } from "@/lib/format";

const PAGES = ["/latest", "/videos", "/photos", "/about", "/team", "/contact", "/advertise", "/editorial-policy", "/privacy-policy", "/terms", "/data-deletion"];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [news, cats, team, tags] = await Promise.all([getSitemapEntries(), getCategories(), getTeam(), getTags(200)]);
  return [
    { url: SITE_URL, changeFrequency: "hourly", priority: 1 },
    ...cats.map((c) => ({ url: `${SITE_URL}${categoryPath(c.slug)}`, changeFrequency: "hourly" as const, priority: 0.8 })),
    ...news.map((n) => ({ url: `${SITE_URL}${newsPath(n)}`, lastModified: n.updated_at ?? n.published_at ?? undefined, changeFrequency: "weekly" as const, priority: 0.7 })),
    ...team.filter((a) => a.slug).map((a) => ({ url: `${SITE_URL}${authorPath(a.slug!)}`, changeFrequency: "weekly" as const, priority: 0.4 })),
    ...tags.map((t) => ({ url: `${SITE_URL}${tagPath(t.slug)}`, changeFrequency: "daily" as const, priority: 0.4 })),
    ...PAGES.map((p) => ({ url: `${SITE_URL}${p}`, changeFrequency: "monthly" as const, priority: 0.3 })),
  ];
}
