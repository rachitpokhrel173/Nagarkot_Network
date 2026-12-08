import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getByCategory, getCategories, getCategoryBySlug } from "@/lib/queries";
import { categoryPath, toNepaliDigits } from "@/lib/format";
import { SITE, SITE_URL } from "@/lib/env";
import { Listing, ListingHeader, PER_PAGE, pageParam } from "@/components/site/Listing";
import { JsonLd } from "@/components/site/JsonLd";

export async function generateMetadata({ params, searchParams }: PageProps<"/category/[slug]">): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const c = await getCategoryBySlug(slug);
  if (!c) return { title: "वर्ग भेटिएन", robots: { index: false } };
  const page = pageParam(sp.page);
  const title = (c.seo_title || `${c.name} समाचार`) + (page > 1 ? ` — पृष्ठ ${toNepaliDigits(page)}` : "");
  const description = c.seo_description || c.description || `${c.name} सम्बन्धी ताजा समाचार, विश्लेषण र अपडेट — ${SITE.name}।`;
  const url = `${SITE_URL}${categoryPath(slug)}${page > 1 ? `?page=${page}` : ""}`;
  return { title, description, alternates: { canonical: url }, openGraph: { url, title, description, ...(c.image_url ? { images: [{ url: c.image_url }] } : {}) } };
}

export default function CategoryPage({ params, searchParams }: PageProps<"/category/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-muted">लोड हुँदैछ…</div>}>
      {Promise.all([params, searchParams]).then(([{ slug }, sp]) => <CategoryList slug={slug} page={pageParam(sp.page)} />)}
    </Suspense>
  );
}

async function CategoryList({ slug, page }: { slug: string; page: number }) {
  const [c, all] = await Promise.all([getCategoryBySlug(slug), getCategories()]);
  if (!c) notFound();
  const { items, total } = await getByCategory(c.id, PER_PAGE, (page - 1) * PER_PAGE);
  if (page > 1 && !items.length) notFound();
  const others = all.filter((x) => x.id !== c.id).slice(0, 10);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "गृहपृष्ठ", item: SITE_URL },
            { "@type": "ListItem", position: 2, name: c.name, item: `${SITE_URL}${categoryPath(c.slug)}` },
          ],
        }}
      />
      <Listing
        header={
          <ListingHeader kicker={c.name_english ?? undefined} title={c.name} description={c.description}>
            {others.length > 0 && (
              <nav aria-label="अन्य वर्ग" className="mt-4 flex flex-wrap gap-2">
                {others.map((o) => (
                  <Link key={o.id} href={categoryPath(o.slug)} className="rounded-full border border-line px-3 py-1 text-sm hover:border-brand hover:text-brand">{o.name}</Link>
                ))}
              </nav>
            )}
          </ListingHeader>
        }
        items={items}
        total={total}
        page={page}
        basePath={categoryPath(c.slug)}
        empty="यस वर्गमा अहिलेसम्म समाचार छैन।"
        adPlacement="category"
      />
    </>
  );
}
