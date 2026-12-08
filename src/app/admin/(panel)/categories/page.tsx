import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { PageHeader } from "@/components/admin/parts";
import { CategoryManager, type CategoryRow } from "@/components/admin/CategoryManager";

export const metadata = { title: "Categories" };

export default function CategoriesPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Categories />
    </Suspense>
  );
}

async function Categories() {
  const { supabase } = await pagePermission("categories.manage");
  const { data: cats } = await supabase
    .from("categories")
    .select("id,name,name_english,slug,description,image_url,seo_title,seo_description,color,display_order,is_active,show_on_home")
    .order("display_order")
    .order("id");
  const counts = await Promise.all(
    (cats ?? []).map((c) => supabase.from("news").select("id", { count: "exact", head: true }).eq("category_id", c.id).then((r) => r.count ?? 0)),
  );
  const rows: CategoryRow[] = (cats ?? []).map((c, i) => ({ ...c, articles: counts[i] })) as CategoryRow[];
  return (
    <div>
      <PageHeader title="Categories" description="Sections of the website. Order here is the order in the menu and on the homepage." />
      <CategoryManager rows={rows} />
    </div>
  );
}
