import { currentStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { loadAnalytics, parseRange } from "@/lib/analytics";

/** CSV export of the analytics page (same numbers, same permission). */
export async function GET(request: Request) {
  const { supabase, staff } = await currentStaff();
  if (!staff || staff.mustChangePassword || !can(staff.role, "analytics.view")) return new Response("Forbidden", { status: 403 });
  const url = new URL(request.url);
  const range = parseRange(url.searchParams.get("range"));
  const kind = url.searchParams.get("kind") ?? "summary";
  const a = await loadAnalytics(supabase, Number(range));

  const cell = (v: unknown) => {
    const s = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s; // no spreadsheet formulas
    return /[",\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
  };
  const table = (head: string[], rows: unknown[][]) => [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n");

  const sections: Record<string, () => string> = {
    series: () => table(["period", "views", "published"], a.series.map((d) => [d.key, d.views, d.published])),
    articles: () => table(["news_id", "title", "published_at", "views"], a.top.map((t) => [t.news_id, t.title, t.published_at, t.views])),
    categories: () => table(["category", "live_articles", "views"], a.categories.map((c) => [c.name, c.articles, c.views])),
    authors: () => table(["writer", "articles", "views"], a.authors.map((w) => [w.author, w.articles, w.views])),
    searches: () => table(["search", "times"], a.searches.map((s) => [s.query, s.total])),
  };
  const body =
    kind in sections
      ? sections[kind]()
      : Object.entries(sections).map(([name, fn]) => `# ${name}\r\n${fn()}`).join("\r\n\r\n");
  const file = `nagarkot-analytics-${kind}-${range}d-${a.since}.csv`;
  return new Response("﻿" + body, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": `attachment; filename="${file}"`, "Cache-Control": "no-store" },
  });
}
