import Link from "next/link";
import { PlayCircle } from "lucide-react";
import type { NewsCard } from "@/lib/types";
import { categoryPath, excerptOf, newsPath, toNepaliDigits } from "@/lib/format";
import { NewsImage } from "./NewsImage";
import { TimeAgo } from "./TimeAgo";

// Editorial card system. Every card links its image and headline to the article; dates are BS.

export function CategoryBadge({ n, solid = false }: { n: Pick<NewsCard, "category">; solid?: boolean }) {
  if (!n.category) return null;
  return (
    <Link
      href={categoryPath(n.category.slug)}
      className={
        solid
          ? "inline-block bg-brand px-2 py-0.5 text-xs font-bold text-white hover:bg-brand-dark"
          : "text-[0.8rem] font-bold text-brand hover:underline"
      }
    >
      {n.category.name}
    </Link>
  );
}

function Flags({ n }: { n: NewsCard }) {
  if (!n.is_exclusive && !n.video_url) return null;
  return (
    <span className="flex gap-1.5">
      {n.is_exclusive && <span className="bg-ink px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-white">Exclusive</span>}
    </span>
  );
}

export function Meta({ n, author = false, className = "" }: { n: NewsCard; author?: boolean; className?: string }) {
  const name = n.author?.full_name || n.author_name;
  return (
    <div className={`flex flex-wrap items-center gap-x-2 text-[0.8rem] text-muted ${className}`}>
      {author && name && <span className="font-semibold text-body">{name}</span>}
      {author && name && <span aria-hidden>·</span>}
      <TimeAgo iso={n.published_at} />
    </div>
  );
}

const VideoMark = ({ n }: { n: NewsCard }) =>
  n.video_url ? (
    <span className="pointer-events-none absolute bottom-2 left-2 grid h-9 w-9 place-items-center rounded-full bg-ink/80 text-white">
      <PlayCircle className="h-5 w-5" aria-label="भिडियो" />
    </span>
  ) : null;

/** Hero lead: very large headline over a wide photo */
export function LeadStory({ n }: { n: NewsCard }) {
  return (
    <article className="group">
      <Link href={newsPath(n)} className="relative block">
        <NewsImage src={n.image_url} alt={n.image_alt || n.title} priority sizes="(max-width:1024px) 100vw, 760px" className="aspect-[16/9]" />
        <VideoMark n={n} />
      </Link>
      <div className="mt-4 flex items-center gap-3">
        <CategoryBadge n={n} solid />
        <Flags n={n} />
      </div>
      <Link href={newsPath(n)}>
        <h2 className="headline group-link mt-2 text-[1.75rem] transition-colors sm:text-[2.35rem]">{n.title}</h2>
      </Link>
      <p className="mt-3 text-[1.05rem] leading-relaxed text-body line-clamp-3">{excerptOf(n, 240)}</p>
      <Meta n={n} author className="mt-3" />
    </article>
  );
}

/** Text-led headline (Onlinekhabar style): giant centred headline, photo below */
export function BannerStory({ n }: { n: NewsCard }) {
  return (
    <article className="group border-b border-line py-7 text-center">
      <Link href={newsPath(n)}>
        <h2 className="headline group-link mx-auto max-w-5xl text-[1.9rem] transition-colors sm:text-[2.6rem] lg:text-[3.1rem]">{n.title}</h2>
      </Link>
      {n.excerpt && <p className="mx-auto mt-3 max-w-3xl text-[1.05rem] text-muted line-clamp-2">{n.excerpt}</p>}
      <Meta n={n} author className="mt-3 justify-center" />
    </article>
  );
}

/** Medium card: image on top */
export function StoryCard({ n, size = "md", showExcerpt = false, showCategory = true }: { n: NewsCard; size?: "md" | "lg"; showExcerpt?: boolean; showCategory?: boolean }) {
  return (
    <article className="group">
      <Link href={newsPath(n)} className="relative block">
        <NewsImage src={n.image_url} alt={n.image_alt || n.title} sizes={size === "lg" ? "(max-width:768px) 100vw, 50vw" : "(max-width:640px) 100vw, (max-width:1024px) 50vw, 25vw"} className="aspect-[16/10] rounded-sm" />
        <VideoMark n={n} />
      </Link>
      {showCategory && <div className="mt-2.5"><CategoryBadge n={n} /></div>}
      <Link href={newsPath(n)}>
        <h3 className={`headline group-link ${showCategory ? "mt-1" : "mt-2.5"} transition-colors line-clamp-3 ${size === "lg" ? "text-[1.35rem] sm:text-[1.6rem]" : "text-[1.02rem] sm:text-[1.08rem]"}`}>{n.title}</h3>
      </Link>
      {showExcerpt && <p className={`mt-1.5 text-[0.95rem] text-muted line-clamp-2 ${size === "lg" ? "" : "max-sm:hidden"}`}>{excerptOf(n, 150)}</p>}
      <Meta n={n} className="mt-1.5" />
    </article>
  );
}

/** Row: thumbnail beside the headline */
export function RowCard({ n, showExcerpt = false, showCategory = true, imageSide = "right" }: { n: NewsCard; showExcerpt?: boolean; showCategory?: boolean; imageSide?: "left" | "right" }) {
  return (
    <article className={`group flex gap-4 border-b border-line py-4 first:pt-0 last:border-0 last:pb-0 ${imageSide === "left" ? "flex-row-reverse" : ""}`}>
      <div className="min-w-0 flex-1">
        {showCategory && <CategoryBadge n={n} />}
        <Link href={newsPath(n)}>
          <h3 className="headline group-link mt-0.5 text-[1.08rem] transition-colors line-clamp-3">{n.title}</h3>
        </Link>
        {showExcerpt && <p className="mt-1 hidden text-[0.95rem] text-muted line-clamp-2 sm:block">{excerptOf(n, 160)}</p>}
        <Meta n={n} className="mt-1.5" />
      </div>
      <Link href={newsPath(n)} className="relative block w-28 shrink-0 sm:w-36" tabIndex={-1} aria-hidden>
        <NewsImage src={n.image_url} alt="" sizes="144px" className="aspect-[4/3] rounded-sm" />
      </Link>
    </article>
  );
}

/** Headline only (sidebars) */
export function HeadlineItem({ n, rank }: { n: NewsCard; rank?: number }) {
  return (
    <article className="group flex gap-3 border-b border-line py-3 first:pt-0 last:border-0">
      {rank !== undefined && (
        <span className="headline w-7 shrink-0 text-[1.7rem] leading-none text-brand/85">{toNepaliDigits(rank)}</span>
      )}
      <div className="min-w-0">
        <Link href={newsPath(n)}>
          <h3 className="headline group-link text-[1rem] transition-colors line-clamp-3">{n.title}</h3>
        </Link>
        <Meta n={n} className="mt-1" />
      </div>
    </article>
  );
}

/** Photo-forward overlay card (photo gallery / featured strips) */
export function OverlayCard({ n, className = "aspect-[4/3]" }: { n: NewsCard; className?: string }) {
  return (
    <article className="group relative overflow-hidden rounded-sm">
      <Link href={newsPath(n)} className="block">
        <NewsImage src={n.image_url} alt={n.image_alt || n.title} sizes="(max-width:640px) 100vw, 33vw" className={className} />
        <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 p-4">
          {n.category && <span className="text-xs font-bold text-white/80">{n.category.name}</span>}
          <h3 className="headline mt-1 text-[1.08rem] text-white line-clamp-3">{n.title}</h3>
        </div>
        <VideoMark n={n} />
      </Link>
    </article>
  );
}

export function SectionHeader({ title, href, more = "थप" }: { title: React.ReactNode; href?: string; more?: string }) {
  return (
    <div className="section-head">
      <h2>{href ? <Link href={href} className="hover:text-brand">{title}</Link> : title}</h2>
      {href && (
        <Link href={href} className="pb-2 text-sm font-semibold text-muted hover:text-brand">
          {more} →
        </Link>
      )}
    </div>
  );
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <p className="rounded-md border border-dashed border-line px-4 py-10 text-center text-muted">{children}</p>;
}
