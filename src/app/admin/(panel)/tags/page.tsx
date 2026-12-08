import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { PageHeader } from "@/components/admin/parts";
import { TagManager } from "@/components/admin/TagManager";

export const metadata = { title: "Tags" };

export default function TagsPage({ searchParams }: PageProps<"/admin/tags">) {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      {searchParams.then((sp) => <Tags q={typeof sp.q === "string" ? sp.q.slice(0, 60) : ""} />)}
    </Suspense>
  );
}

async function Tags({ q }: { q: string }) {
  const { supabase } = await pagePermission("tags.manage");
  let query = supabase.from("tags").select("id,name,slug,news_tags(count)").order("name").limit(500);
  const term = q.replace(/[%_\\,()."]/g, " ").trim();
  if (term) query = query.ilike("name", `%${term}%`);
  const { data } = await query;
  const rows = (data ?? []).map((t) => ({
    id: t.id as number,
    name: t.name as string,
    slug: t.slug as string,
    count: (Array.isArray(t.news_tags) ? (t.news_tags[0] as { count: number } | undefined)?.count : 0) ?? 0,
  }));
  return (
    <div>
      <PageHeader title="Tags" description="Rename, merge duplicates (e.g. “काठमाडौं” and “काठमाण्डौ”), or remove tags. Writers add tags from the editor." />
      <form className="mb-4 flex gap-2" action="/admin/tags">
        <input name="q" defaultValue={q} placeholder="Search tags…" className="input max-w-sm" aria-label="Search tags" />
        <button className="btn">Search</button>
      </form>
      <TagManager rows={rows} />
    </div>
  );
}
