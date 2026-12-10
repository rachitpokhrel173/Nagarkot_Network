import Link from "next/link";
import { after } from "next/server";
import { Suspense } from "react";
import { AlertTriangle, PenSquare } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { processDueFacebookPublications } from "@/lib/facebook/publish";
import { getConnectionInfo } from "@/lib/facebook/connection";
import { Card, FbBadge, StatusBadge, fmtDate, fmtNum, EmptyRow } from "@/components/admin/parts";
import { BarList, ColumnChart, StatTile } from "@/components/admin/charts";
import type { NewsStatus } from "@/lib/roles";

export const metadata = { title: "Dashboard" };

const nepalDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "Asia/Kathmandu" }); // YYYY-MM-DD

export default function DashboardPage({ searchParams }: PageProps<"/admin">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading dashboard…</p>}>
      {searchParams.then((sp) => <Dashboard denied={sp.denied === "1"} />)}
    </Suspense>
  );
}

async function Dashboard({ denied }: { denied: boolean }) {
  const { supabase, staff } = await requireStaff();
  const role = staff.role;
  const seesAll = can(role, "news.view_all");
  const analytics = can(role, "analytics.view");

  const now = new Date();
  const today = nepalDay(now);
  const since30 = nepalDay(new Date(now.getTime() - 29 * 86400_000));
  const todayStart = new Date(`${today}T00:00:00+05:45`).toISOString();

  const head = { count: "exact" as const, head: true };
  const n = (q: PromiseLike<{ count: number | null }>) => Promise.resolve(q).then((r) => r.count ?? 0, () => 0);
  // Writers only see their own articles (RLS also enforces this); counts below follow the same scope.
  const scoped = () => supabase.from("news").select("id", head);

  const [publishedToday, published, drafts, pending, scheduled, subscribers, daily, categories, recent, review, top, fbFailed, connection] = await Promise.all([
    n(scoped().in("status", ["published", "scheduled"]).gte("published_at", todayStart).lte("published_at", now.toISOString())),
    n(scoped().in("status", ["published", "scheduled"]).lte("published_at", now.toISOString())),
    n(scoped().eq("status", "draft")),
    n(scoped().eq("status", "pending_review")),
    n(scoped().eq("status", "scheduled").gt("published_at", now.toISOString())),
    can(role, "subscribers.view") ? n(supabase.from("newsletter_subscribers").select("id", head).eq("is_active", true)) : Promise.resolve(null),
    analytics ? supabase.rpc("analytics_daily", { since: since30 }).then((r) => (r.data ?? []) as { day: string; views: number; published: number }[]) : Promise.resolve([]),
    analytics ? supabase.rpc("analytics_categories", { since: since30 }).then((r) => (r.data ?? []) as { name: string; articles: number; views: number }[]) : Promise.resolve([]),
    supabase
      .from("news")
      .select("id,title,status,published_at,updated_at,views,author_name,facebook_publications(status,fb_post_url,last_error)")
      .order("updated_at", { ascending: false })
      .limit(8)
      .then((r) => r.data ?? []),
    can(role, "news.approve")
      ? supabase.from("news").select("id,title,author_name,updated_at").eq("status", "pending_review").order("updated_at", { ascending: true }).limit(6).then((r) => r.data ?? [])
      : Promise.resolve([]),
    seesAll
      ? supabase.from("news").select("id,title,views,published_at").in("status", ["published", "scheduled"]).lte("published_at", now.toISOString()).order("views", { ascending: false }).limit(6).then((r) => r.data ?? [])
      : Promise.resolve([]),
    can(role, "facebook.publish") ? n(supabase.from("facebook_publications").select("id", head).eq("status", "failed")) : Promise.resolve(0),
    can(role, "facebook.publish") && isServiceRoleConfigured() ? getConnectionInfo().catch(() => null) : Promise.resolve(undefined),
  ]);

  // Safety net for the scheduler: shares any due Facebook posts after this response is sent.
  if (can(role, "facebook.publish") && isServiceRoleConfigured()) after(() => processDueFacebookPublications(5).then(() => {}, () => {}));

  const views30 = daily.reduce((s, d) => s + Number(d.views), 0);
  const dayLabel = (iso: string) => new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const fbStatus = (row: { facebook_publications?: unknown }) => {
    const p = row.facebook_publications as { status: string; fb_post_url: string | null; last_error: string | null } | { status: string; fb_post_url: string | null; last_error: string | null }[] | null;
    const one = Array.isArray(p) ? p[0] : p;
    return one ?? null;
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-[1.6rem] font-bold text-ink">नमस्ते, {staff.full_name || staff.email.split("@")[0]}</h1>
          <p className="text-sm text-muted">{now.toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu", weekday: "long", day: "numeric", month: "long", year: "numeric" })}</p>
        </div>
        {can(role, "news.create") && (
          <Link href="/admin/news/new" className="btn-brand"><PenSquare className="h-4 w-4" /> Write news</Link>
        )}
      </div>

      {denied && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="h-4 w-4" /> Your role doesn&apos;t have access to that page.
        </p>
      )}
      {connection && connection.status === "invalid" && can(role, "facebook.publish") && (
        <p role="alert" className="flex items-center gap-2 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="h-4 w-4" /> The Facebook Page connection stopped working. {can(role, "integrations.manage") ? <Link href="/admin/settings/social-media" className="font-semibold underline">Reconnect</Link> : "Ask an administrator to reconnect it."}
        </p>
      )}
      {seesAll && publishedToday === 0 && (
        <p className="rounded-lg border border-line bg-white px-4 py-3 text-sm text-muted">Nothing has been published today yet.</p>
      )}

      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        <StatTile label={seesAll ? "Published today" : "My articles today"} value={publishedToday} href="/admin/news?status=published" />
        <StatTile label={seesAll ? "Live articles" : "My live articles"} value={published} href="/admin/news?status=published" />
        <StatTile label="Drafts" value={drafts} href="/admin/news?status=draft" />
        <StatTile label="Awaiting review" value={pending} href="/admin/news?status=pending_review" />
        <StatTile label="Scheduled" value={scheduled} href="/admin/news?status=scheduled" />
        {analytics ? (
          <StatTile label="Page views, 30 days" value={views30} note="Counted on article pages" href="/admin/analytics" />
        ) : subscribers !== null ? (
          <StatTile label="Newsletter subscribers" value={subscribers} />
        ) : fbFailed ? (
          <StatTile label="Failed Facebook shares" value={fbFailed} href="/admin/facebook?status=failed" />
        ) : null}
      </div>

      {analytics && (
        <div className="grid gap-6 xl:grid-cols-3">
          <Card title="Article views per day, last 30 days" className="xl:col-span-2" actions={<Link href="/admin/analytics" className="text-xs font-semibold text-muted hover:text-ink">Full analytics →</Link>}>
            <ColumnChart
              valueLabel="views"
              data={daily.map((d) => ({ label: dayLabel(d.day), value: Number(d.views), detail: `${d.published} published` }))}
            />
          </Card>
          <Card title="Views by category, 30 days">
            <BarList
              valueLabel="views"
              labelHeader="Category"
              limit={8}
              data={categories.map((c) => ({ label: c.name, value: Number(c.views), detail: `${c.articles} articles` }))}
            />
          </Card>
        </div>
      )}

      <div className="grid gap-6 xl:grid-cols-3">
        <Card title={seesAll ? "Recently updated" : "My recent articles"} className="xl:col-span-2" padded={false} actions={<Link href="/admin/news" className="text-xs font-semibold text-muted hover:text-ink">All news →</Link>}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr><th>Headline</th><th>Status</th><th className="hidden text-right sm:table-cell">Views</th><th className="hidden sm:table-cell">Updated</th></tr>
              </thead>
              <tbody>
                {recent.length === 0 && <EmptyRow colSpan={4}>No articles yet. <Link href="/admin/news/new" className="font-semibold text-ink underline">Write the first one</Link>.</EmptyRow>}
                {recent.map((r) => {
                  const fb = fbStatus(r);
                  return (
                    <tr key={r.id}>
                      <td className="max-w-md">
                        <Link href={`/admin/news/${r.id}`} className="line-clamp-2 font-semibold text-ink hover:text-brand">{r.title}</Link>
                        {r.author_name && <span className="text-xs text-muted">{r.author_name}</span>}
                      </td>
                      <td>
                        <div className="flex flex-wrap gap-1">
                          <StatusBadge status={r.status as NewsStatus} />
                          {fb && <FbBadge status={fb.status} url={fb.fb_post_url} error={fb.last_error} />}
                        </div>
                      </td>
                      <td className="hidden text-right tabular-nums sm:table-cell">{fmtNum(r.views)}</td>
                      <td className="hidden whitespace-nowrap text-xs text-muted sm:table-cell">{fmtDate(r.updated_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="space-y-6">
          {can(role, "news.approve") && (
            <Card title={`Awaiting review (${pending})`}>
              {review.length === 0 ? (
                <p className="text-sm text-muted">Nothing waiting. All caught up.</p>
              ) : (
                <ul className="space-y-3">
                  {review.map((r) => (
                    <li key={r.id}>
                      <Link href={`/admin/news/${r.id}`} className="line-clamp-2 text-sm font-semibold text-ink hover:text-brand">{r.title}</Link>
                      <span className="text-xs text-muted">{r.author_name ?? "—"} · {fmtDate(r.updated_at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
          {seesAll && (
            <Card title="Most read (all time)">
              {top.length === 0 ? (
                <p className="text-sm text-muted">No views recorded yet.</p>
              ) : (
                <ol className="space-y-3">
                  {top.map((t, i) => (
                    <li key={t.id} className="flex gap-3">
                      <span className="w-5 shrink-0 text-lg font-bold leading-none text-muted">{i + 1}</span>
                      <span className="min-w-0">
                        <Link href={`/admin/news/${t.id}`} className="line-clamp-2 text-sm font-semibold text-ink hover:text-brand">{t.title}</Link>
                        <span className="text-xs tabular-nums text-muted">{fmtNum(t.views)} views</span>
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </Card>
          )}
          {can(role, "facebook.publish") && (
            <Card title="Facebook">
              {connection === undefined ? (
                <p className="text-sm text-muted">Facebook needs SUPABASE_SERVICE_ROLE_KEY on the server.</p>
              ) : connection ? (
                <p className="text-sm">
                  Connected to <strong>{connection.page_name}</strong>
                  {connection.status === "invalid" && <span className="text-red-700">: needs reconnecting</span>}.
                  {fbFailed > 0 && <> <Link href="/admin/facebook?status=failed" className="font-semibold text-red-700 underline">{fbFailed} failed share{fbFailed > 1 ? "s" : ""}</Link>.</>}
                </p>
              ) : (
                <p className="text-sm text-muted">
                  No Page connected.{" "}
                  {can(role, "integrations.manage") && <Link href="/admin/settings/social-media" className="font-semibold text-ink underline">Connect Facebook</Link>}
                </p>
              )}
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
