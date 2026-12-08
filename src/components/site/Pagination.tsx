import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { toNepaliDigits } from "@/lib/format";

/** Numbered pagination. `href(page)` builds each page's URL; page 1 is the clean URL. */
export function Pagination({ page, pages, href }: { page: number; pages: number; href: (p: number) => string }) {
  if (pages <= 1) return null;
  const nums = new Set([1, pages, page - 1, page, page + 1].filter((p) => p >= 1 && p <= pages));
  const list = [...nums].sort((a, b) => a - b);
  const item = "grid h-10 min-w-10 place-items-center rounded-md border px-3 text-sm font-semibold";
  return (
    <nav aria-label="पृष्ठहरू" className="mt-10 flex flex-wrap items-center justify-center gap-2">
      {page > 1 && (
        <Link href={href(page - 1)} rel="prev" className={`${item} border-line hover:border-ink`} aria-label="अघिल्लो पृष्ठ">
          <ChevronLeft className="h-4 w-4" />
        </Link>
      )}
      {list.map((p, i) => (
        <span key={p} className="flex items-center gap-2">
          {i > 0 && p - list[i - 1] > 1 && <span className="text-muted">…</span>}
          {p === page ? (
            <span aria-current="page" className={`${item} border-ink bg-ink text-white`}>{toNepaliDigits(p)}</span>
          ) : (
            <Link href={href(p)} className={`${item} border-line hover:border-ink`}>{toNepaliDigits(p)}</Link>
          )}
        </span>
      ))}
      {page < pages && (
        <Link href={href(page + 1)} rel="next" className={`${item} border-line hover:border-ink`} aria-label="अर्को पृष्ठ">
          <ChevronRight className="h-4 w-4" />
        </Link>
      )}
    </nav>
  );
}
