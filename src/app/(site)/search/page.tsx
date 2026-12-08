import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { after } from "next/server";
import { getTags, searchNews } from "@/lib/queries";
import { publicClient } from "@/lib/supabase/public";
import { tagPath, toNepaliDigits } from "@/lib/format";
import { EmptyState, RowCard } from "@/components/site/NewsCards";
import { Pagination } from "@/components/site/Pagination";
import { SearchBox } from "@/components/site/SearchBox";
import { Sidebar } from "@/components/site/Sidebar";
import { pageParam } from "@/components/site/Listing";

export const metadata: Metadata = { title: "खोज", robots: { index: false, follow: true } };
const PER = 15;

export default function SearchPage({ searchParams }: PageProps<"/search">) {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          <h1 className="headline mb-5 text-[2rem]">समाचार खोज्नुहोस्</h1>
          <Suspense fallback={<p className="text-muted">खोजी हुँदैछ…</p>}>
            {searchParams.then((sp) => (
              <Results q={String(Array.isArray(sp.q) ? sp.q[0] : (sp.q ?? "")).slice(0, 80)} page={pageParam(sp.page)} />
            ))}
          </Suspense>
        </div>
        <aside className="lg:col-span-4">
          <Sidebar />
        </aside>
      </div>
    </div>
  );
}

async function Results({ q, page }: { q: string; page: number }) {
  const term = q.trim();
  const [{ items, total }, tags] = await Promise.all([searchNews(term, page, PER), getTags(16)]);
  if (term.length >= 2 && page === 1) {
    // Privacy-conscious search stats: query text + daily count only (no IP, no user)
    after(async () => {
      await publicClient()?.rpc("log_search", { q: term });
    });
  }
  const pages = Math.ceil(total / PER);
  return (
    <>
      <SearchBox key={term} initial={term} />
      {term.length > 0 && term.length < 2 && <p className="mt-6 text-muted">कम्तीमा २ अक्षर लेख्नुहोस्।</p>}
      {term.length >= 2 && (
        <section className="mt-8" aria-live="polite">
          <p className="mb-4 text-sm text-muted">
            &ldquo;<span className="font-semibold text-ink">{term}</span>&rdquo; — {toNepaliDigits(total)} परिणाम
          </p>
          {items.length ? (
            items.map((n) => <RowCard key={n.id} n={n} showExcerpt />)
          ) : (
            <EmptyState>
              कुनै परिणाम भेटिएन। अर्को शब्द वा छोटो शब्दबाट खोजी हेर्नुहोस्।
            </EmptyState>
          )}
          <Pagination page={page} pages={pages} href={(p) => `/search?q=${encodeURIComponent(term)}${p > 1 ? `&page=${p}` : ""}`} />
        </section>
      )}
      {tags.length > 0 && (term.length < 2 || !items.length) && (
        <section className="mt-10">
          <h2 className="mb-3 font-bold">लोकप्रिय विषय</h2>
          <div className="flex flex-wrap gap-2">
            {tags.map((t) => (
              <Link key={t.id} href={tagPath(t.slug)} className="rounded-full border border-line px-3 py-1 text-sm hover:border-brand hover:text-brand">#{t.name}</Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
