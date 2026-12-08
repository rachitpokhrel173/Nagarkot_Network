import Link from "next/link";
import { Suspense } from "react";
import { Download } from "lucide-react";
import { pagePermission } from "@/lib/auth";
import { RANGES, loadAnalytics, parseRange, type RangeKey } from "@/lib/analytics";
import { Card, PageHeader } from "@/components/admin/parts";
import { BarList, ColumnChart, StatTile } from "@/components/admin/charts";

export const metadata = { title: "Analytics" };

export default function AnalyticsPage({ searchParams }: PageProps<"/admin/analytics">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading analytics…</p>}>
      {searchParams.then((sp) => <Analytics range={parseRange(sp.range)} />)}
    </Suspense>
  );
}

async function Analytics({ range }: { range: RangeKey }) {
  const { supabase } = await pagePermission("analytics.view");
  const days = Number(range);
  const a = await loadAnalytics(supabase, days);
  const totalViews = a.series.reduce((s, d) => s + d.views, 0);
  const totalPublished = a.series.reduce((s, d) => s + d.published, 0);
  const fb = Object.fromEntries(a.facebook.map((f) => [f.status, Number(f.total)]));
  const label = (key: string) =>
    key.length === 7
      ? new Date(`${key}-15T00:00:00Z`).toLocaleDateString("en-GB", { month: "short", year: "2-digit" })
      : new Date(`${key}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const csv = (kind: string) => `/admin/export/analytics?range=${range}&kind=${kind}`;
  const unit = days > 90 ? "month" : "day";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Analytics"
        description="Article page views counted on this website, without cookies or personal data. Numbers start from when view counting was installed."
      />
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Date range">
        {(Object.keys(RANGES) as RangeKey[]).map((r) => (
          <Link key={r} href={`/admin/analytics?range=${r}`} aria-current={r === range ? "true" : undefined} className={r === range ? "btn-primary btn-sm" : "btn btn-sm"}>
            {RANGES[r]}
          </Link>
        ))}
        <a href={csv("summary")} className="btn-ghost btn-sm ml-auto"><Download className="h-4 w-4" /> Export CSV</a>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatTile label="Article views" value={totalViews} note={RANGES[range]} />
        <StatTile label="Articles published" value={totalPublished} note={RANGES[range]} />
        <StatTile label="Views per article published" value={totalPublished ? Math.round(totalViews / totalPublished).toLocaleString("en-IN") : "—"} note="All views ÷ new articles" />
        <StatTile label="Facebook posts" value={fb.published ?? 0} note={fb.failed ? `${fb.failed} failed` : "None failed"} href="/admin/facebook" />
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title={`Article views per ${unit}`} actions={<a href={csv("series")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <ColumnChart valueLabel="views" labelHeader={unit === "day" ? "Date" : "Month"} data={a.series.map((d) => ({ label: label(d.key), value: d.views }))} />
        </Card>
        <Card title={`Articles published per ${unit}`} actions={<a href={csv("series")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <ColumnChart valueLabel="articles" labelHeader={unit === "day" ? "Date" : "Month"} data={a.series.map((d) => ({ label: label(d.key), value: d.published }))} />
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Most read articles" padded={false} actions={<a href={csv("articles")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead><tr><th className="w-8">#</th><th>Article</th><th className="text-right">Views</th></tr></thead>
              <tbody>
                {a.top.length === 0 && <tr><td colSpan={3} className="!py-8 text-center text-muted">No views recorded in this period.</td></tr>}
                {a.top.map((t, i) => (
                  <tr key={t.news_id}>
                    <td className="text-muted">{i + 1}</td>
                    <td><Link href={`/admin/news/${t.news_id}`} className="line-clamp-2 font-medium hover:text-brand">{t.title}</Link></td>
                    <td className="text-right tabular-nums">{Number(t.views).toLocaleString("en-IN")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
        <Card title="Views by category" actions={<a href={csv("categories")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <BarList valueLabel="views" labelHeader="Category" limit={12} data={a.categories.map((c) => ({ label: c.name, value: Number(c.views), detail: `${c.articles} live articles` }))} />
        </Card>
      </div>

      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Writers (articles published in period)" padded={false} actions={<a href={csv("authors")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <table className="table">
            <thead><tr><th>Writer</th><th className="text-right">Articles</th><th className="text-right">Views</th></tr></thead>
            <tbody>
              {a.authors.length === 0 && <tr><td colSpan={3} className="!py-8 text-center text-muted">No articles in this period.</td></tr>}
              {a.authors.map((w) => (
                <tr key={w.author}><td>{w.author}</td><td className="text-right tabular-nums">{Number(w.articles)}</td><td className="text-right tabular-nums">{Number(w.views).toLocaleString("en-IN")}</td></tr>
              ))}
            </tbody>
          </table>
        </Card>
        <Card title="What readers searched for" padded={false} actions={<a href={csv("searches")} className="text-xs font-semibold text-muted hover:text-ink">CSV</a>}>
          <table className="table">
            <thead><tr><th>Search</th><th className="text-right">Times</th></tr></thead>
            <tbody>
              {a.searches.length === 0 && <tr><td colSpan={2} className="!py-8 text-center text-muted">No searches recorded in this period.</td></tr>}
              {a.searches.map((s) => <tr key={s.query}><td>{s.query}</td><td className="text-right tabular-nums">{Number(s.total)}</td></tr>)}
            </tbody>
          </table>
        </Card>
      </div>
    </div>
  );
}
