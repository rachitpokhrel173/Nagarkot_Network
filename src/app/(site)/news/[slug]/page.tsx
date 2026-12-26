import type { Metadata } from "next";
import Image from "next/image";
import { photoThumb } from "@/lib/photo";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { Suspense } from "react";
import { Clock, RefreshCw } from "lucide-react";
import { getArticleBySlug, getComments, getRelated, getSlugById, resolveOldSlug } from "@/lib/queries";
import { authorPath, bsDate, categoryPath, excerptOf, newsPath, readingMinutes, tagPath, toNepaliDigits, videoEmbedUrl } from "@/lib/format";
import { articleHtml, splitForAd } from "@/lib/content";
import { SITE, SITE_URL } from "@/lib/env";
import type { News } from "@/lib/types";
import { NewsImage } from "@/components/site/NewsImage";
import { SectionHeader, StoryCard } from "@/components/site/NewsCards";
import { ShareButtons } from "@/components/site/ShareButtons";
import { ViewCounter } from "@/components/site/ViewCounter";
import { Sidebar } from "@/components/site/Sidebar";
import { AdSlot } from "@/components/site/AdSlot";
import { JsonLd } from "@/components/site/JsonLd";
import { CommentForm } from "@/components/site/CommentForm";

const decode = (s: string) => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};

/** Finds the article, or redirects old links (/news/123 and renamed slugs) to the current URL. */
async function load(rawSlug: string): Promise<News> {
  const slug = decode(rawSlug).normalize("NFC");
  const n = await getArticleBySlug(slug);
  if (n) return n;
  if (/^\d+$/.test(slug)) {
    const current = await getSlugById(Number(slug));
    if (current) permanentRedirect(newsPath({ slug: current, id: 0 }));
  }
  const renamed = await resolveOldSlug(slug);
  if (renamed && renamed !== slug) permanentRedirect(newsPath({ slug: renamed, id: 0 }));
  notFound();
}

const appId = process.env.NEXT_PUBLIC_META_APP_ID || undefined;

export async function generateMetadata({ params }: PageProps<"/news/[slug]">): Promise<Metadata> {
  const slug = decode((await params).slug).normalize("NFC");
  const n = await getArticleBySlug(slug);
  if (!n) return { title: "समाचार", robots: { index: false } };
  const title = n.seo_title || n.title;
  const description = n.seo_description || excerptOf(n, 200);
  const url = `${SITE_URL}${newsPath(n)}`;
  const author = n.author?.full_name || n.author_name || SITE.name;
  const images = n.image_url ? [{ url: n.image_url, width: 1200, height: 630, alt: n.image_alt || n.title }] : [{ url: "/og-default.jpg", width: 1200, height: 630 }];
  return {
    title,
    description,
    keywords: n.seo_keywords?.split(",").map((k) => k.trim()).filter(Boolean),
    authors: [{ name: author, url: n.author?.slug ? `${SITE_URL}${authorPath(n.author.slug)}` : undefined }],
    alternates: { canonical: url },
    robots: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    openGraph: {
      type: "article",
      url,
      title,
      description,
      locale: "ne_NP",
      siteName: `${SITE.name} | ${SITE.nameEn}`,
      publishedTime: n.published_at ?? undefined,
      modifiedTime: n.updated_at,
      section: n.category?.name,
      authors: [author],
      tags: n.tags?.map((t) => t.tag.name),
      images,
    },
    twitter: { card: "summary_large_image", title, description, images: images.map((i) => i.url) },
  };
}

export default function ArticlePage({ params }: PageProps<"/news/[slug]">) {
  return (
    <Suspense fallback={<ArticleSkeleton />}>
      {params.then(({ slug }) => <Article rawSlug={slug} />)}
    </Suspense>
  );
}

async function Article({ rawSlug }: { rawSlug: string }) {
  const n = await load(rawSlug);
  const tags = (n.tags ?? []).map((t) => t.tag);
  const [related, comments] = await Promise.all([
    getRelated(n, tags.map((t) => t.id), 6),
    n.allow_comments ? getComments(n.id) : Promise.resolve([]),
  ]);
  const url = `${SITE_URL}${newsPath(n)}`;
  const html = articleHtml(n);
  const [bodyA, bodyB] = splitForAd(html);
  const minutes = n.reading_minutes || readingMinutes(n.content);
  const authorName = n.author?.full_name || n.author_name || SITE.name;
  const video = videoEmbedUrl(n.video_url);
  const edited = n.published_at && new Date(n.updated_at).getTime() - new Date(n.published_at).getTime() > 10 * 60_000;

  const ld = [
    {
      "@context": "https://schema.org",
      "@type": "NewsArticle",
      headline: n.title.slice(0, 110),
      alternativeHeadline: n.title_en || undefined,
      description: n.seo_description || excerptOf(n, 200),
      image: n.image_url ? [n.image_url] : [`${SITE_URL}/og-default.jpg`],
      datePublished: n.published_at,
      dateModified: n.updated_at,
      inLanguage: "ne",
      articleSection: n.category?.name,
      keywords: [...tags.map((t) => t.name), ...(n.seo_keywords?.split(",").map((k) => k.trim()) ?? [])].filter(Boolean).join(", ") || undefined,
      wordCount: undefined,
      author: n.author?.slug
        ? { "@type": "Person", name: authorName, url: `${SITE_URL}${authorPath(n.author.slug)}`, jobTitle: n.author.designation || undefined }
        : { "@type": "Organization", name: authorName, url: SITE_URL },
      publisher: { "@id": `${SITE_URL}/#organization`, "@type": "NewsMediaOrganization", name: SITE.nameEn, logo: { "@type": "ImageObject", url: `${SITE_URL}/logo.png` } },
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      isAccessibleForFree: true,
      ...(video ? { video: { "@type": "VideoObject", name: n.title, embedUrl: video, thumbnailUrl: n.image_url || `${SITE_URL}/og-default.jpg`, uploadDate: n.published_at } } : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "गृहपृष्ठ", item: SITE_URL },
        ...(n.category ? [{ "@type": "ListItem", position: 2, name: n.category.name, item: `${SITE_URL}${categoryPath(n.category.slug)}` }] : []),
        { "@type": "ListItem", position: n.category ? 3 : 2, name: n.title, item: url },
      ],
    },
  ];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <JsonLd data={ld} />
      <div className="grid gap-12 lg:grid-cols-12">
        <article className="min-w-0 lg:col-span-8">
          <nav aria-label="Breadcrumb" className="mb-4 flex flex-wrap items-center gap-1.5 text-sm text-muted">
            <Link href="/" className="hover:text-brand">गृहपृष्ठ</Link>
            {n.category && (
              <>
                <span aria-hidden>/</span>
                <Link href={categoryPath(n.category.slug)} className="font-semibold text-brand hover:underline">{n.category.name}</Link>
              </>
            )}
          </nav>

          <header>
            <div className="flex flex-wrap items-center gap-2">
              {n.is_breaking && <span className="bg-brand px-2 py-0.5 text-xs font-bold text-white">ब्रेकिङ</span>}
              {n.is_exclusive && <span className="bg-ink px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-white">Exclusive</span>}
            </div>
            <h1 className="headline mt-2 text-[1.95rem] sm:text-[2.55rem] lg:text-[2.8rem]">{n.title}</h1>
            {n.title_en && <p lang="en" className="mt-2 text-lg font-medium text-muted">{n.title_en}</p>}
            {n.excerpt && <p className="mt-4 border-l-4 border-brand pl-4 text-[1.15rem] leading-relaxed text-body">{n.excerpt}</p>}

            <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-y border-line py-4">
              <div className="flex items-center gap-3">
                {n.author?.avatar_url ? (
                  <Image src={photoThumb(n.author.avatar_url)} alt="" width={48} height={48} unoptimized={!/supabase\.co/.test(n.author.avatar_url)} className="h-12 w-12 rounded-full object-cover" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-full bg-brand-soft font-bold text-brand" aria-hidden>{authorName.slice(0, 1)}</span>
                )}
                <div className="text-sm">
                  {n.author?.slug ? (
                    <Link href={authorPath(n.author.slug)} className="font-bold text-ink hover:text-brand">{authorName}</Link>
                  ) : (
                    <span className="font-bold text-ink">{authorName}</span>
                  )}
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-muted">
                    <time dateTime={n.published_at ?? undefined}>{bsDate(n.published_at, { weekday: true, time: true })}</time>
                    {edited && (
                      <span className="flex items-center gap-1"><RefreshCw className="h-3 w-3" aria-hidden />अपडेट: <time dateTime={n.updated_at}>{bsDate(n.updated_at, { time: true })}</time></span>
                    )}
                    <span className="flex items-center gap-1"><Clock className="h-3 w-3" aria-hidden />{toNepaliDigits(minutes)} मिनेट पढाइ</span>
                  </div>
                </div>
              </div>
              <div className="lg:hidden"><ShareButtons url={url} title={n.title} appId={appId} /></div>
            </div>
          </header>

          <div className="relative mt-6 lg:grid lg:grid-cols-[3.5rem_1fr] lg:gap-6">
            <div className="hidden lg:block">
              <div className="sticky top-24"><ShareButtons url={url} title={n.title} appId={appId} layout="rail" /></div>
            </div>
            <div className="min-w-0">
              {n.image_url && (
                <figure className="mb-7">
                  <NewsImage src={n.image_url} alt={n.image_alt || n.title} priority sizes="(max-width:1024px) 100vw, 760px" className="aspect-[16/9] rounded-sm" />
                  {n.image_caption && <figcaption className="mt-2 text-sm text-muted">{n.image_caption}</figcaption>}
                </figure>
              )}

              <div className="article-body" dangerouslySetInnerHTML={{ __html: bodyA }} />
              {bodyB && (
                <>
                  <AdSlot placement="in_article" className="my-8 border-y border-line py-5" />
                  <div className="article-body mt-[1.15em]" dangerouslySetInnerHTML={{ __html: bodyB }} />
                </>
              )}

              {video && (
                <div className="mt-8">
                  <iframe src={video} title={`भिडियो: ${n.title}`} loading="lazy" allowFullScreen allow="accelerometer; encrypted-media; gyroscope; picture-in-picture" className="aspect-video w-full rounded-sm border-0" />
                </div>
              )}

              {n.gallery?.length > 0 && (
                <section aria-label="फोटो ग्यालरी" className="mt-10">
                  <h2 className="headline mb-4 text-xl">फोटो ग्यालरी</h2>
                  <div className="grid gap-4 sm:grid-cols-2">
                    {n.gallery.map((g, i) => (
                      <figure key={g.url + i}>
                        <a href={g.url} target="_blank" rel="noopener" className="group block">
                          <NewsImage src={g.url} alt={g.alt || g.caption || `${n.title} — फोटो ${i + 1}`} sizes="(max-width:640px) 100vw, 380px" className="aspect-[4/3] rounded-sm" />
                        </a>
                        {g.caption && <figcaption className="mt-1.5 text-sm text-muted">{g.caption}</figcaption>}
                      </figure>
                    ))}
                  </div>
                </section>
              )}

              {tags.length > 0 && (
                <div className="mt-10 flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-muted">ट्याग:</span>
                  {tags.map((t) => (
                    <Link key={t.id} href={tagPath(t.slug)} className="rounded-full border border-line px-3 py-1 text-sm hover:border-brand hover:text-brand">#{t.name}</Link>
                  ))}
                </div>
              )}

              <div className="mt-8 border-t border-line pt-6"><ShareButtons url={url} title={n.title} appId={appId} /></div>

              {n.author && (
                <aside className="mt-10 flex gap-4 rounded-md bg-surface p-5">
                  {n.author.avatar_url && (
                    <Image src={photoThumb(n.author.avatar_url)} alt="" width={64} height={64} unoptimized={!/supabase\.co/.test(n.author.avatar_url)} className="h-16 w-16 shrink-0 rounded-full object-cover" />
                  )}
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-wider text-muted">लेखक</div>
                    {n.author.slug ? (
                      <Link href={authorPath(n.author.slug)} className="headline text-lg hover:text-brand">{n.author.full_name}</Link>
                    ) : (
                      <span className="headline text-lg">{n.author.full_name}</span>
                    )}
                    {n.author.designation && <div className="text-sm text-muted">{n.author.designation}</div>}
                  </div>
                </aside>
              )}

              {n.allow_comments && (
                <section id="comments" aria-label="प्रतिक्रिया" className="mt-12">
                  <SectionHeader title={`प्रतिक्रिया${comments.length ? ` (${toNepaliDigits(comments.length)})` : ""}`} />
                  {comments.length > 0 && (
                    <ol className="mb-8 space-y-5">
                      {comments.map((c) => (
                        <li key={c.id} className="border-b border-line pb-5 last:border-0">
                          <div className="flex items-baseline gap-2">
                            <span className="font-bold">{c.author_name}</span>
                            <time dateTime={c.created_at} className="text-xs text-muted">{bsDate(c.created_at, { time: true })}</time>
                          </div>
                          <p className="mt-1 whitespace-pre-line text-body">{c.body}</p>
                        </li>
                      ))}
                    </ol>
                  )}
                  <CommentForm newsId={n.id} />
                </section>
              )}
            </div>
          </div>
          <ViewCounter id={n.id} />
        </article>

        <aside className="lg:col-span-4">
          <Sidebar latest excludeId={n.id} />
        </aside>
      </div>

      {related.length > 0 && (
        <section className="mt-14 border-t border-line pt-10">
          <SectionHeader title="सम्बन्धित समाचार" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => <StoryCard key={r.id} n={r} />)}
          </div>
        </section>
      )}
    </div>
  );
}

function ArticleSkeleton() {
  return (
    <div className="mx-auto max-w-7xl animate-pulse px-4 py-10">
      <div className="max-w-4xl space-y-4">
        <div className="h-4 w-40 rounded bg-surface" />
        <div className="h-10 w-11/12 rounded bg-surface" />
        <div className="h-10 w-2/3 rounded bg-surface" />
        <div className="aspect-[16/9] rounded bg-surface" />
        <div className="h-4 rounded bg-surface" />
        <div className="h-4 w-5/6 rounded bg-surface" />
      </div>
    </div>
  );
}
