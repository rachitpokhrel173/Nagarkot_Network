import type { Metadata } from "next";
import { Suspense } from "react";
import { getPaged } from "@/lib/queries";
import { SITE_URL } from "@/lib/env";
import { Listing, ListingHeader, PER_PAGE, pageParam } from "@/components/site/Listing";

export async function generateMetadata({ searchParams }: PageProps<"/latest">): Promise<Metadata> {
  const page = pageParam((await searchParams).page);
  return { title: "ताजा समाचार", description: "नगरकोट नेटवर्कका सबै पछिल्ला समाचार", alternates: { canonical: `${SITE_URL}/latest${page > 1 ? `?page=${page}` : ""}` } };
}

export default function Page({ searchParams }: PageProps<"/latest">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-muted">लोड हुँदैछ…</div>}>
      {searchParams.then((sp) => <List page={pageParam(sp.page)} />)}
    </Suspense>
  );
}

async function List({ page }: { page: number }) {
  const { items, total } = await getPaged("latest", PER_PAGE, (page - 1) * PER_PAGE);
  return <Listing header={<ListingHeader title="ताजा समाचार" description="नगरकोट नेटवर्कका सबै पछिल्ला समाचार" />} items={items} total={total} page={page} basePath="/latest" empty="समाचार छैन।" variant="rows" />;
}
