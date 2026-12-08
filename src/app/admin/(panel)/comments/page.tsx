import Link from "next/link";
import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { can } from "@/lib/roles";
import { newsPath } from "@/lib/format";
import { PageHeader, FilterTabs, AdminPagination } from "@/components/admin/parts";
import { CommentModeration, type CommentRow } from "@/components/admin/CommentModeration";

export const metadata = { title: "Comments" };
const STATUSES = ["pending", "approved", "rejected", "spam"] as const;
const PER = 40;

export default function CommentsPage({ searchParams }: PageProps<"/admin/comments">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => {
        const s = typeof sp.status === "string" && (STATUSES as readonly string[]).includes(sp.status) ? sp.status : "pending";
        return <Comments status={s as (typeof STATUSES)[number]} page={Math.max(1, Number(sp.page) || 1)} />;
      })}
    </Suspense>
  );
}

async function Comments({ status, page }: { status: (typeof STATUSES)[number]; page: number }) {
  const { supabase, staff } = await pagePermission("comments.moderate");
  const head = { count: "exact" as const, head: true };
  const [list, ...counts] = await Promise.all([
    supabase
      .from("comments")
      .select("id,author_name,body,status,created_at,news:news(id,slug,title)", { count: "exact" })
      .eq("status", status)
      .order("created_at", { ascending: status === "pending" })
      .range((page - 1) * PER, page * PER - 1),
    ...STATUSES.map((s) => supabase.from("comments").select("id", head).eq("status", s).then((r) => r.count ?? 0)),
  ]);
  const rows: CommentRow[] = (list.data ?? []).map((c) => {
    const n = (Array.isArray(c.news) ? c.news[0] : c.news) as { id: number; slug: string | null; title: string } | null;
    return { id: c.id, author_name: c.author_name, body: c.body, status: c.status, created_at: c.created_at, news: n ? { title: n.title, href: newsPath(n), editHref: `/admin/news/${n.id}` } : null };
  });
  const label = { pending: "Waiting", approved: "Approved", rejected: "Rejected", spam: "Spam" };
  return (
    <div>
      <PageHeader title="Comments" description={<>Reader comments appear only after approval. <Link href="/editorial-policy" target="_blank" className="underline">Editorial policy</Link> applies.</>} />
      <FilterTabs active={status} tabs={STATUSES.map((s, i) => ({ key: s, label: label[s], count: counts[i] as number, href: `/admin/comments?status=${s}` }))} />
      <CommentModeration rows={rows} canDelete={can(staff.role, "settings.manage")} status={status} />
      <AdminPagination page={page} pages={Math.ceil((list.count ?? 0) / PER)} href={(p) => `/admin/comments?status=${status}&page=${p}`} />
    </div>
  );
}
