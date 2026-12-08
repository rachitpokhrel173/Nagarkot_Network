import { Suspense } from "react";
import { pagePermission } from "@/lib/auth";
import { PageHeader } from "@/components/admin/parts";
import { AdManager, type AdRow } from "@/components/admin/AdManager";

export const metadata = { title: "Advertisements" };

export default function AdsPage() {
  return (
    <Suspense fallback={<p className="text-sm text-muted">Loading…</p>}>
      <Ads />
    </Suspense>
  );
}

async function Ads() {
  const { supabase } = await pagePermission("ads.manage");
  const { data } = await supabase.from("ads").select("id,title,placement,image_url,link_url,alt_text,is_active,starts_at,ends_at,sort_order,impressions,clicks").order("placement").order("sort_order");
  return (
    <div>
      <PageHeader title="Advertisements" description="Banner ads by position. Impressions and clicks are counted without cookies. Ads are labelled “विज्ञापन” on the site." />
      <AdManager rows={(data ?? []) as AdRow[]} now={new Date().getTime()} />
    </div>
  );
}
