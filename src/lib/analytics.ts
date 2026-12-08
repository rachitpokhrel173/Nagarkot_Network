import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const RANGES = { "7": "Last 7 days", "30": "Last 30 days", "90": "Last 90 days", "365": "Last 12 months" } as const;
export type RangeKey = keyof typeof RANGES;
export const parseRange = (v: unknown): RangeKey => (typeof v === "string" && v in RANGES ? (v as RangeKey) : "30");

/** First day (Nepal calendar date, YYYY-MM-DD) of a range ending today. */
export function rangeStart(days: number): string {
  return new Date(Date.now() - (days - 1) * 86400_000).toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" });
}

export async function loadAnalytics(db: SupabaseClient, days: number) {
  const since = rangeStart(days);
  const rpc = <T,>(fn: string, args: Record<string, unknown>) => db.rpc(fn, args).then((r) => (r.data ?? []) as T[], () => [] as T[]);
  const [daily, monthly, categories, authors, searches, top, facebook] = await Promise.all([
    days <= 90 ? rpc<{ day: string; views: number; published: number }>("analytics_daily", { since }) : Promise.resolve([]),
    days > 90 ? rpc<{ month: string; views: number; published: number }>("analytics_monthly", { months: 12 }) : Promise.resolve([]),
    rpc<{ category_id: number; name: string; articles: number; views: number }>("analytics_categories", { since }),
    rpc<{ author: string; articles: number; views: number }>("analytics_authors", { since }),
    rpc<{ query: string; total: number }>("analytics_searches", { since }),
    rpc<{ news_id: number; title: string; published_at: string | null; views: number }>("analytics_top_articles", { since, lim: 20 }),
    rpc<{ status: string; total: number }>("analytics_facebook", { since }),
  ]);
  const series = days <= 90
    ? daily.map((d) => ({ key: d.day, views: Number(d.views), published: Number(d.published) }))
    : monthly.map((m) => ({ key: m.month.slice(0, 7), views: Number(m.views), published: Number(m.published) }));
  return { since, series, categories, authors, searches, top, facebook };
}
