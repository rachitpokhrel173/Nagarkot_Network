import Link from "next/link";
import Image from "next/image";
import { photoThumb } from "@/lib/photo";
import { PlayCircle } from "lucide-react";
import { getByCategory, getCategories, getFlagged, getLatest, getPhotoStories, getVideos } from "@/lib/queries";
import type { Category, NewsCard } from "@/lib/types";
import { categoryPath, newsPath } from "@/lib/format";
import { EmptyState, LeadStory, OverlayCard, RowCard, SectionHeader, StoryCard, Meta } from "@/components/site/NewsCards";
import { NewsImage } from "@/components/site/NewsImage";
import { Sidebar } from "@/components/site/Sidebar";
import { AdSlot } from "@/components/site/AdSlot";

export default async function HomePage() {
  const [featured, latest, picks, exclusive, videos, photos, categories] = await Promise.all([
    getFlagged("is_featured", 6),
    getLatest(30),
    getFlagged("is_editors_pick", 4),
    getFlagged("is_exclusive", 3),
    getVideos(4),
    getPhotoStories(6),
    getCategories(),
  ]);

  if (!latest.length) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-24">
        <EmptyState>अहिलेसम्म कुनै समाचार प्रकाशित भएको छैन।</EmptyState>
      </div>
    );
  }

  // Hero: editors' featured stories first, topped up with the newest news. Nothing repeats below it.
  const hero = [...featured, ...latest.filter((n) => !featured.some((f) => f.id === n.id))].slice(0, 4);
  const [lead, ...secondary] = hero;
  const shown = new Set(hero.map((n) => n.id));
  const fresh = latest.filter((n) => !shown.has(n.id));

  const homeCats = categories.filter((c) => c.show_on_home);
  const opinion = homeCats.find((c) => c.slug === "opinion");
  const sections = await Promise.all(
    homeCats.filter((c) => c !== opinion).map(async (c) => ({ c, items: (await getByCategory(c.id, 5)).items })),
  );
  const opinionItems = opinion ? (await getByCategory(opinion.id, 4)).items : [];

  return (
    <div className="mx-auto max-w-7xl px-4">
      {/* ── Hero ── */}
      <section aria-label="मुख्य समाचार" className="grid gap-8 border-b border-line py-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <LeadStory n={lead} />
        </div>
        <div className="lg:col-span-4 lg:border-l lg:border-line lg:pl-8">
          <div className="grid gap-6 sm:grid-cols-3 lg:grid-cols-1">
            {secondary.map((n) => (
              <StoryCard key={n.id} n={n} />
            ))}
          </div>
        </div>
      </section>

      <AdSlot placement="home_banner" className="mx-auto max-w-5xl py-8" />

      {/* ── Latest + sidebar ── */}
      <section className="grid gap-10 py-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          <SectionHeader title="ताजा समाचार" href="/latest" more="सबै" />
          {fresh.length ? (
            <div className="grid gap-x-8 md:grid-cols-2">
              <div>{fresh.slice(0, 6).map((n) => <RowCard key={n.id} n={n} />)}</div>
              <div className="mt-4 border-t border-line pt-4 md:mt-0 md:border-0 md:pt-0">{fresh.slice(6, 12).map((n) => <RowCard key={n.id} n={n} />)}</div>
            </div>
          ) : (
            <EmptyState>थप समाचार चाँडै…</EmptyState>
          )}

          {picks.length > 0 && (
            <div className="mt-12">
              <SectionHeader title="सम्पादकको रोजाइ" />
              <div className="grid gap-6 sm:grid-cols-2">
                {picks.map((n) => <StoryCard key={n.id} n={n} showExcerpt />)}
              </div>
            </div>
          )}
        </div>
        <aside className="lg:col-span-4">
          <Sidebar />
        </aside>
      </section>

      {/* ── Exclusive reports ── */}
      {exclusive.length > 0 && (
        <section className="py-8">
          <SectionHeader title="विशेष रिपोर्ट" />
          <div className="grid gap-5 md:grid-cols-3">
            {exclusive.map((n) => <OverlayCard key={n.id} n={n} className="aspect-[4/3]" />)}
          </div>
        </section>
      )}

      {/* ── Category sections ── */}
      {sections
        .filter((s) => s.items.length)
        .map(({ c, items }, i) => (
          <CategorySection key={c.id} c={c} items={items} flip={i % 2 === 1} />
        ))}

      {/* ── Opinion & interviews ── */}
      {opinion && opinionItems.length > 0 && (
        <section className="py-8">
          <SectionHeader title="विचार / अन्तर्वार्ता" href={categoryPath(opinion.slug)} />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {opinionItems.map((n) => <OpinionCard key={n.id} n={n} />)}
          </div>
        </section>
      )}

      {/* ── Video news ── */}
      {videos.length > 0 && (
        <section className="-mx-4 my-8 bg-ink px-4 py-10 text-white sm:mx-0 sm:rounded-md sm:px-8">
          <div className="mb-6 flex items-end justify-between border-b border-white/15 pb-3">
            <h2 className="headline flex items-center gap-2 text-[1.35rem] text-white"><PlayCircle className="h-6 w-6 text-[#ff5a6e]" /> भिडियो समाचार</h2>
            <Link href="/videos" className="text-sm font-semibold text-white/70 hover:text-white">सबै →</Link>
          </div>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {videos.map((n) => (
              <Link key={n.id} href={newsPath(n)} className="group block">
                <div className="relative">
                  <NewsImage src={n.image_url} alt={n.image_alt || n.title} sizes="(max-width:640px) 100vw, 25vw" className="aspect-video rounded-sm" />
                  <span className="absolute inset-0 grid place-items-center"><PlayCircle className="h-12 w-12 text-white drop-shadow-lg" /></span>
                </div>
                <h3 className="headline mt-3 text-[1.02rem] text-white line-clamp-2 group-hover:text-[#ffb3bd]">{n.title}</h3>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* ── Photo gallery ── */}
      {photos.length > 0 && (
        <section className="py-8">
          <SectionHeader title="फोटो ग्यालरी" href="/photos" more="सबै" />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {photos.map((n, i) => <OverlayCard key={n.id} n={n} className={i === 0 ? "aspect-[4/3] md:aspect-[4/3]" : "aspect-[4/3]"} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function CategorySection({ c, items, flip }: { c: Category; items: NewsCard[]; flip: boolean }) {
  const [first, ...rest] = items;
  return (
    <section className="border-t border-line py-10 first-of-type:border-0">
      <SectionHeader title={c.name} href={categoryPath(c.slug)} />
      <div className={`grid gap-8 lg:grid-cols-12 ${flip ? "lg:[&>*:first-child]:order-2" : ""}`}>
        <div className="lg:col-span-7">
          <StoryCard n={first} size="lg" showExcerpt />
        </div>
        <div className="lg:col-span-5">
          {rest.map((n) => <RowCard key={n.id} n={n} />)}
        </div>
      </div>
    </section>
  );
}

function OpinionCard({ n }: { n: NewsCard }) {
  const a = n.author;
  return (
    <article className="group rounded-md border border-line p-5">
      <div className="flex items-center gap-3">
        {a?.avatar_url ? (
          <Image src={photoThumb(a.avatar_url)} alt="" width={48} height={48} unoptimized={!/supabase\.co/.test(a.avatar_url)} className="h-12 w-12 rounded-full object-cover" />
        ) : (
          <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft font-bold text-brand">{(a?.full_name || n.author_name || "न").slice(0, 1)}</span>
        )}
        <div className="min-w-0">
          <div className="truncate font-semibold">{a?.full_name || n.author_name || "नगरकोट नेटवर्क"}</div>
          {a?.designation && <div className="truncate text-xs text-muted">{a.designation}</div>}
        </div>
      </div>
      <Link href={newsPath(n)}>
        <h3 className="headline group-link mt-3 text-[1.08rem] transition-colors line-clamp-3">{n.title}</h3>
      </Link>
      <Meta n={n} className="mt-2" />
    </article>
  );
}

