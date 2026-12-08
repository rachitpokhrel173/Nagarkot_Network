import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getByTag, getTagBySlug } from "@/lib/queries";
import { tagPath, toNepaliDigits } from "@/lib/format";
import { SITE_URL } from "@/lib/env";
import { Listing, ListingHeader, PER_PAGE, pageParam } from "@/components/site/Listing";

const decode = (s: string) => { try { return decodeURIComponent(s).normalize("NFC"); } catch { return s; } };

export async function generateMetadata({ params, searchParams }: PageProps<"/tag/[slug]">): Promise<Metadata> {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const t = await getTagBySlug(decode(slug));
  if (!t) return { title: "ट्याग भेटिएन", robots: { index: false } };
  const page = pageParam(sp.page);
  return {
    title: `#${t.name}${page > 1 ? ` — पृष्ठ ${toNepaliDigits(page)}` : ""}`,
    description: `${t.name} सम्बन्धी सबै समाचार।`,
    alternates: { canonical: `${SITE_URL}${tagPath(t.slug)}${page > 1 ? `?page=${page}` : ""}` },
  };
}

export default function TagPage({ params, searchParams }: PageProps<"/tag/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-muted">लोड हुँदैछ…</div>}>
      {Promise.all([params, searchParams]).then(([{ slug }, sp]) => <TagList slug={decode(slug)} page={pageParam(sp.page)} />)}
    </Suspense>
  );
}

async function TagList({ slug, page }: { slug: string; page: number }) {
  const t = await getTagBySlug(slug);
  if (!t) notFound();
  const { items, total } = await getByTag(t.id, PER_PAGE, (page - 1) * PER_PAGE);
  return (
    <Listing
      header={<ListingHeader kicker="ट्याग" title={`#${t.name}`} description={`${toNepaliDigits(total)} समाचार`} />}
      items={items}
      total={total}
      page={page}
      basePath={tagPath(t.slug)}
      empty="यो ट्यागमा समाचार छैन।"
    />
  );
}
