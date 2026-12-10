import Link from "next/link";
import { Suspense } from "react";
import { PenSquare, Search } from "lucide-react";
import { requireStaff } from "@/lib/auth";
import { can, STATUSES, STATUS_LABEL } from "@/lib/roles";
import { PageHeader, FilterTabs, AdminPagination } from "@/components/admin/parts";
import { NewsTable, type NewsRow } from "@/components/admin/NewsTable";

export const metadata = { title: "News" };
const PER_PAGE = 30;

type Filter = { status: string; q: string; cat: string; page: number };

export default function NewsListPage({ searchParams }: PageProps<"/admin/news">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => {
        const one = (v: string | string[] | undefined) => (typeof v === "string" ? v : "");
        return <NewsList f={{ status: one(sp.status) || "all", q: one(sp.q).slice(0, 100), cat: one(sp.cat), page: Math.max(1, Number(one(sp.page)) || 1) }} />;
      })}
    </Suspense>
  );
}

async function NewsList({ f }: { f: Filter }) {
  const { supabase, staff } = await requireStaff();
  const href = (patch: Partial<Filter>) => {
    const next = { ...f, page: 1, ...patch };
    const p = new URLSearchParams();
    if (next.status !== "all") p.set("status", next.status);
    if (next.q) p.set("q", next.q);
    if (next.cat) p.set("cat", next.cat);
    if (next.page > 1) p.set("page", String(next.page));
    const s = p.toString();
    return `/admin/news${s ? `?${s}` : ""}`;
  };

  let q = supabase
    .from("news")
    .select(
      "id,slug,title,status,image_url,views,published_at,updated_at,created_at,is_breaking,is_featured,author_name,source,category:categories(id,name),facebook_publications(status,fb_post_url,last_error)",
      { count: "exact" },
    );
  if ((STATUSES as readonly string[]).includes(f.status)) q = q.eq("status", f.status);
  if (f.status === "breaking") q = q.eq("is_breaking", true);
  if (f.status === "featured") q = q.eq("is_featured", true);
  if (f.status === "mine") q = q.or(`created_by.eq.${staff.id},author_id.eq.${staff.id}`);
  if (f.cat && /^\d+$/.test(f.cat)) q = q.eq("category_id", Number(f.cat));
  if (f.q) {
    const term = f.q.replace(/[%_\,()."]/g, " ").trim();
    if (term) q = q.or(`title.ilike.%${term}%,author_name.ilike.%${term}%,title_en.ilike.%${term}%`);
  }
  q = q.order(f.status === "scheduled" ? "published_at" : "updated_at", { ascending: f.status === "scheduled", nullsFirst: false }).range((f.page - 1) * PER_PAGE, f.page * PER_PAGE - 1);

  const [{ data, count, error }, { data: cats }] = await Promise.all([q, supabase.from("categories").select("id,name").order("display_order")]);
  const rows = (data ?? []).map((r) => {
    const fb = Array.isArray(r.facebook_publications) ? r.facebook_publications[0] : r.facebook_publications;
    const cat = Array.isArray(r.category) ? r.category[0] : r.category;
    return { ...r, category: cat ?? null, fb: fb ?? null } as unknown as NewsRow;
  });
  const pages = Math.max(1, Math.ceil((count ?? 0) / PER_PAGE));

  const tabs = [
    { key: "all", label: "All" },
    ...(can(staff.role, "news.view_all") ? [{ key: "mine", label: "Mine" }] : []),
    { key: "published", label: STATUS_LABEL.published },
    { key: "draft", label: STATUS_LABEL.draft },
    { key: "pending_review", label: STATUS_LABEL.pending_review },
    { key: "approved", label: STATUS_LABEL.approved },
    { key: "scheduled", label: STATUS_LABEL.scheduled },
    { key: "archived", label: STATUS_LABEL.archived },
    { key: "breaking", label: "Breaking" },
    { key: "featured", label: "Featured" },
  ].map((t) => ({ ...t, href: href({ status: t.key }) }));

  return (
    <div>
      <PageHeader
        title="News"
        description={`${(count ?? 0).toLocaleString("en-IN")} article${count === 1 ? "" : "s"}${can(staff.role, "news.view_all") ? "" : " (yours)"}`}
        actions={can(staff.role, "news.create") && <Link href="/admin/news/new" className="btn-brand"><PenSquare className="h-4 w-4" /> Write news</Link>}
      />
      <FilterTabs tabs={tabs} active={f.status} />
      <form action="/admin/news" className="mb-4 flex flex-wrap gap-2">
        {f.status !== "all" && <input type="hidden" name="status" value={f.status} />}
        <label className="relative min-w-0 flex-1 basis-full sm:basis-auto sm:min-w-[220px]">
          <span className="sr-only">Search headline or author</span>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input name="q" defaultValue={f.q} placeholder="Search headline or author…" className="input pl-9" />
        </label>
        <label className="min-w-0 flex-1 sm:flex-none">
          <span className="sr-only">Category</span>
          <select name="cat" defaultValue={f.cat} className="input w-full sm:w-auto">
            <option value="">All categories</option>
            {(cats ?? []).map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </label>
        <button className="btn">Filter</button>
        {(f.q || f.cat) && <Link href={href({ q: "", cat: "" })} className="btn-ghost">Clear</Link>}
      </form>
      {error ? (
        <p role="alert" className="rounded-lg bg-red-50 p-4 text-sm text-red-800">Could not load articles. If the database upgrade has not been run yet, see README → Migrations.</p>
      ) : (
        <NewsTable
          rows={rows}
          perms={{
            publish: can(staff.role, "news.publish"),
            delete: can(staff.role, "news.delete"),
            flags: can(staff.role, "news.flags"),
            facebook: can(staff.role, "facebook.publish"),
            create: can(staff.role, "news.create"),
          }}
        />
      )}
      <AdminPagination page={f.page} pages={pages} href={(p) => href({ ...f, page: p })} />
    </div>
  );
}

