import type { Metadata } from "next";
import { Suspense } from "react";
import { getPaged } from "@/lib/queries";
import { SITE_URL } from "@/lib/env";
import { Listing, ListingHeader, PER_PAGE, pageParam } from "@/components/site/Listing";

export async function generateMetadata({ searchParams }: PageProps<"/videos">): Promise<Metadata> {
  const page = pageParam((await searchParams).page);
  return { title: "भिडियो समाचार", description: "भिडियो सहितका समाचार र रिपोर्ट", alternates: { canonical: `${SITE_URL}/videos${page > 1 ? `?page=${page}` : ""}` } };
}

export default function Page({ searchParams }: PageProps<"/videos">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-muted">लोड हुँदैछ…</div>}>
      {searchParams.then((sp) => <List page={pageParam(sp.page)} />)}
    </Suspense>
  );
}

async function List({ page }: { page: number }) {
  const { items, total } = await getPaged("videos", PER_PAGE, (page - 1) * PER_PAGE);
  return <Listing header={<ListingHeader title="भिडियो समाचार" description="भिडियो सहितका समाचार र रिपोर्ट" />} items={items} total={total} page={page} basePath="/videos" empty="भिडियो समाचार छैन।" variant="rows" />;
}
