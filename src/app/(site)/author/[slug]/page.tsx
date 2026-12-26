import type { Metadata } from "next";
import Image from "next/image";
import { photoThumb } from "@/lib/photo";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Globe } from "lucide-react";
import { getAuthorBySlug, getByAuthor } from "@/lib/queries";
import { authorPath, toNepaliDigits } from "@/lib/format";
import { SITE, SITE_URL } from "@/lib/env";
import { Listing, PER_PAGE, pageParam } from "@/components/site/Listing";
import { JsonLd } from "@/components/site/JsonLd";
import { FacebookIcon, XIcon } from "@/components/site/BrandIcons";

const decode = (s: string) => { try { return decodeURIComponent(s); } catch { return s; } };

export async function generateMetadata({ params }: PageProps<"/author/[slug]">): Promise<Metadata> {
  const a = await getAuthorBySlug(decode((await params).slug));
  if (!a) return { title: "लेखक भेटिएन", robots: { index: false } };
  const description = a.bio?.slice(0, 200) || `${a.full_name}${a.designation ? `, ${a.designation}` : ""} — ${SITE.name}`;
  return {
    title: a.full_name,
    description,
    alternates: { canonical: `${SITE_URL}${authorPath(a.slug!)}` },
    openGraph: { type: "profile", title: a.full_name, description, ...(a.avatar_url ? { images: [{ url: a.avatar_url }] } : {}) },
  };
}

export default function AuthorPage({ params, searchParams }: PageProps<"/author/[slug]">) {
  return (
    <Suspense fallback={<div className="mx-auto max-w-7xl px-4 py-10 text-muted">लोड हुँदैछ…</div>}>
      {Promise.all([params, searchParams]).then(([{ slug }, sp]) => <AuthorList slug={decode(slug)} page={pageParam(sp.page)} />)}
    </Suspense>
  );
}

async function AuthorList({ slug, page }: { slug: string; page: number }) {
  const a = await getAuthorBySlug(slug);
  if (!a) notFound();
  const { items, total } = await getByAuthor(a.id, PER_PAGE, (page - 1) * PER_PAGE);
  const socials = [
    a.facebook_url && { href: a.facebook_url, label: "Facebook", Icon: FacebookIcon },
    a.twitter_url && { href: a.twitter_url, label: "X", Icon: XIcon },
    a.website_url && { href: a.website_url, label: "Website", Icon: Globe },
  ].filter(Boolean) as { href: string; label: string; Icon: (p: { className?: string }) => React.ReactNode }[];
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "ProfilePage",
          mainEntity: {
            "@type": "Person",
            name: a.full_name,
            jobTitle: a.designation || undefined,
            description: a.bio || undefined,
            image: a.avatar_url || undefined,
            url: `${SITE_URL}${authorPath(slug)}`,
            sameAs: socials.map((s) => s.href),
            worksFor: { "@id": `${SITE_URL}/#organization` },
          },
        }}
      />
      <Listing
        header={
          <header className="mb-8 flex flex-col gap-6 border-b border-line pb-8 sm:flex-row sm:items-center">
            {a.avatar_url ? (
              <Image src={photoThumb(a.avatar_url)} alt={a.full_name} width={120} height={120} unoptimized={!/supabase\.co/.test(a.avatar_url)} className="h-28 w-28 rounded-full object-cover" />
            ) : (
              <span className="grid h-28 w-28 place-items-center rounded-full bg-brand-soft text-4xl font-bold text-brand" aria-hidden>{a.full_name.slice(0, 1)}</span>
            )}
            <div>
              <h1 className="headline text-[2rem]">{a.full_name}</h1>
              {a.designation && <div className="font-semibold text-brand">{a.designation}</div>}
              {a.bio && <p className="mt-2 max-w-2xl whitespace-pre-line text-body">{a.bio}</p>}
              <div className="mt-3 flex items-center gap-3 text-sm text-muted">
                <span>{toNepaliDigits(total)} समाचार</span>
                {socials.map(({ href, label, Icon }) => (
                  <a key={label} href={href} target="_blank" rel="noopener noreferrer me" aria-label={label} className="grid h-8 w-8 place-items-center rounded-full border border-line hover:border-ink">
                    <Icon className="h-4 w-4" />
                  </a>
                ))}
              </div>
            </div>
          </header>
        }
        items={items}
        total={total}
        page={page}
        basePath={authorPath(slug)}
        empty="यो लेखकको समाचार अहिलेसम्म प्रकाशित भएको छैन।"
      />
    </>
  );
}
