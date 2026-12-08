import Link from "next/link";
import { SITE } from "@/lib/env";

/** Layout for information and policy pages: title block, readable column, optional table of contents. */
export function StaticPage({
  kicker,
  title,
  intro,
  updated,
  toc,
  children,
  lang,
}: {
  kicker?: string;
  title: string;
  intro?: React.ReactNode;
  updated?: string;
  toc?: { id: string; label: string }[];
  children: React.ReactNode;
  lang?: string;
}) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10" lang={lang}>
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link href="/" className="hover:text-brand">गृहपृष्ठ</Link> <span aria-hidden>/</span> <span>{title}</span>
      </nav>
      <header className="max-w-3xl border-b border-line pb-6">
        {kicker && <div className="text-sm font-bold uppercase tracking-wider text-brand">{kicker}</div>}
        <h1 className="headline mt-1 text-[2.1rem] sm:text-[2.6rem]">{title}</h1>
        {intro && <div className="mt-3 text-[1.08rem] leading-relaxed text-body">{intro}</div>}
        {updated && <p className="mt-3 text-sm text-muted">{updated}</p>}
      </header>
      <div className={`mt-8 grid gap-12 ${toc ? "lg:grid-cols-[1fr_16rem]" : ""}`}>
        <div className="article-body max-w-3xl !text-[1.04rem] [&_h2]:scroll-mt-24">{children}</div>
        {toc && (
          <aside className="hidden lg:block">
            <nav aria-label="यस पृष्ठमा" className="sticky top-24 rounded-md border border-line p-5 text-sm">
              <div className="mb-3 font-bold">On this page</div>
              <ol className="space-y-2">
                {toc.map((t) => (
                  <li key={t.id}><a href={`#${t.id}`} className="text-muted hover:text-brand">{t.label}</a></li>
                ))}
              </ol>
            </nav>
          </aside>
        )}
      </div>
    </div>
  );
}

export function ContactCard() {
  return (
    <div className="not-prose grid gap-4 rounded-md border border-line bg-surface p-5 text-[0.98rem] sm:grid-cols-3">
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Organisation</div>
        <div className="font-semibold">{SITE.nameEn}</div>
        <div>{SITE.name}</div>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Email</div>
        <a href={`mailto:${SITE.email}`} className="break-all font-semibold">{SITE.email}</a>
      </div>
      <div>
        <div className="text-xs font-semibold uppercase tracking-wider text-muted">Phone</div>
        <a href={`tel:+977${SITE.phone}`} className="font-semibold">{SITE.phone}</a>
      </div>
    </div>
  );
}
