import Link from "next/link";
import { Suspense } from "react";
import { requireStaff } from "@/lib/auth";
import { can } from "@/lib/roles";
import { PageHeader, AdminPagination, fmtDate } from "@/components/admin/parts";

export const metadata = { title: "Activity log" };
const PER = 50;

export default function ActivityPage({ searchParams }: PageProps<"/admin/activity">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => <Activity page={Math.max(1, Number(sp.page) || 1)} type={typeof sp.type === "string" ? sp.type : ""} />)}
    </Suspense>
  );
}

const TYPES = ["news", "category", "tag", "media", "ad", "user", "facebook", "newsletter"];

async function Activity({ page, type }: { page: number; type: string }) {
  const { supabase, staff } = await requireStaff();
  const all = can(staff.role, "activity.view_all");
  let q = supabase.from("activity_log").select("id,action,entity_type,entity_id,summary,created_at,actor:profiles(full_name)", { count: "exact" });
  if (TYPES.includes(type)) q = q.eq("entity_type", type);
  if (!all) q = q.eq("actor_id", staff.id);
  const { data, count } = await q.order("created_at", { ascending: false }).range((page - 1) * PER, page * PER - 1);
  return (
    <div>
      <PageHeader title="Activity log" description={all ? "Who changed what, newest first." : "Your own recent actions."} />
      <div className="mb-4 flex flex-wrap gap-1.5 text-sm">
        <Link href="/admin/activity" className={!type ? "btn-primary btn-sm" : "btn btn-sm"}>All</Link>
        {TYPES.map((t) => <Link key={t} href={`/admin/activity?type=${t}`} className={type === t ? "btn-primary btn-sm" : "btn btn-sm"}>{t}</Link>)}
      </div>
      <div className="card overflow-x-auto">
        <table className="table min-w-[640px]">
          <thead><tr><th>When</th><th>Who</th><th>What</th><th>Details</th></tr></thead>
          <tbody>
            {(data ?? []).length === 0 && <tr><td colSpan={4} className="!py-10 text-center text-muted">No activity recorded yet.</td></tr>}
            {(data ?? []).map((a) => {
              const actor = (Array.isArray(a.actor) ? a.actor[0] : a.actor) as { full_name: string } | null;
              return (
                <tr key={a.id}>
                  <td className="whitespace-nowrap text-xs text-muted">{fmtDate(a.created_at)}</td>
                  <td className="text-sm">{actor?.full_name ?? "System"}</td>
                  <td className="text-sm"><span className="badge bg-surface text-ink-2">{a.entity_type}</span> {a.action.replace(/_/g, " ")}</td>
                  <td className="max-w-lg text-sm">
                    {a.entity_type === "news" && a.entity_id && /^\d+$/.test(a.entity_id) ? <Link href={`/admin/news/${a.entity_id}`} className="hover:underline">{a.summary}</Link> : a.summary}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <AdminPagination page={page} pages={Math.ceil((count ?? 0) / PER)} href={(p) => `/admin/activity?page=${p}${type ? `&type=${type}` : ""}`} />
    </div>
  );
}
