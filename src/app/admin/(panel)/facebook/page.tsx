import Link from "next/link";
import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { getConnectionInfo } from "@/lib/facebook/connection";
import { isServiceRoleConfigured } from "@/lib/server-env";
import { PageHeader, FilterTabs, AdminPagination, fmtDate } from "@/components/admin/parts";
import { FacebookLog, type PubRow } from "@/components/admin/FacebookLog";

export const metadata = { title: "Facebook publishing" };
const TABS = ["all", "pending", "publishing", "published", "failed"] as const;
const PER = 30;

export default function FacebookPage({ searchParams }: PageProps<"/admin/facebook">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => {
        const s = typeof sp.status === "string" && (TABS as readonly string[]).includes(sp.status) ? sp.status : "all";
        return <Log status={s} page={Math.max(1, Number(sp.page) || 1)} />;
      })}
    </Suspense>
  );
}

async function Log({ status, page }: { status: string; page: number }) {
  const { supabase, staff } = await pagePermission("facebook.publish");
  let q = supabase
    .from("facebook_publications")
    .select("news_id,status,post_type,share_after,fb_post_url,attempts,last_attempt_at,last_error,created_at,updated_at,news:news(id,title,status,published_at)", { count: "exact" });
  if (status !== "all") q = q.eq("status", status);
  const head = { count: "exact" as const, head: true };
  const [{ data, count }, conn, ...counts] = await Promise.all([
    q.order("updated_at", { ascending: false }).range((page - 1) * PER, page * PER - 1),
    isServiceRoleConfigured() ? getConnectionInfo().catch(() => null) : Promise.resolve(null),
    ...TABS.slice(1).map((s) => supabase.from("facebook_publications").select("id", head).eq("status", s).then((r) => r.count ?? 0)),
  ]);
  const rows: PubRow[] = (data ?? []).map((r) => {
    const n = (Array.isArray(r.news) ? r.news[0] : r.news) as { id: number; title: string } | null;
    return { ...r, title: n?.title ?? `#${r.news_id}` } as PubRow;
  });
  return (
    <div>
      <PageHeader
        title="Facebook publishing"
        description={
          conn ? (
            <>Page: <strong>{conn.page_name}</strong> · {conn.status === "connected" ? "connected" : <span className="text-red-700">needs reconnecting</span>}{conn.last_published_at && <> · last post {fmtDate(conn.last_published_at)}</>}</>
          ) : (
            <>No Page connected.{can(staff.role, "integrations.manage") && <> <Link href="/admin/settings/social-media" className="underline">Connect one</Link>.</>}</>
          )
        }
      />
      <FilterTabs
        active={status}
        tabs={TABS.map((t, i) => ({ key: t, label: t === "all" ? "All" : t[0].toUpperCase() + t.slice(1), count: i === 0 ? undefined : (counts[i - 1] as number), href: `/admin/facebook${t === "all" ? "" : `?status=${t}`}` }))}
      />
      <FacebookLog rows={rows} />
      <AdminPagination page={page} pages={Math.ceil((count ?? 0) / PER)} href={(p) => `/admin/facebook?${status !== "all" ? `status=${status}&` : ""}page=${p}`} />
      <p className="mt-4 text-xs text-muted">
        Shares are posted the moment an article is published, or by the scheduler (every few minutes) when set for later. A share that timed out is marked failed and never retried automatically, so check the Page before retrying to avoid a duplicate post.
      </p>
    </div>
  );
}
