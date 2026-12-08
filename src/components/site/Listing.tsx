import type { NewsCard } from "@/lib/types";
import { EmptyState, OverlayCard, RowCard, StoryCard } from "./NewsCards";
import { Pagination } from "./Pagination";
import { Sidebar } from "./Sidebar";
import { AdSlot } from "./AdSlot";

export const PER_PAGE = 18;

/** Parses ?page=, clamped to a sane range */
export const pageParam = (v: string | string[] | undefined) => Math.min(500, Math.max(1, Math.floor(Number(Array.isArray(v) ? v[0] : v)) || 1));

/**
 * Standard listing layout: page header, featured first story (page 1), story rows, pagination, sidebar.
 * `variant="grid"` shows photo cards instead (photo gallery).
 */
export function Listing({
  header,
  items,
  total,
  page,
  basePath,
  empty,
  variant = "rows",
  adPlacement,
}: {
  header: React.ReactNode;
  items: NewsCard[];
  total: number;
  page: number;
  basePath: string;
  empty: string;
  variant?: "rows" | "grid";
  adPlacement?: "category";
}) {
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const href = (p: number) => (p === 1 ? basePath : `${basePath}${basePath.includes("?") ? "&" : "?"}page=${p}`);
  const [first, ...rest] = items;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      {header}
      {adPlacement && <AdSlot placement={adPlacement} className="mx-auto mb-8 max-w-5xl" />}
      <div className="grid gap-12 lg:grid-cols-12">
        <div className="min-w-0 lg:col-span-8">
          {!items.length && <EmptyState>{empty}</EmptyState>}
          {variant === "grid" ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {items.map((n) => <OverlayCard key={n.id} n={n} />)}
            </div>
          ) : (
            <>
              {page === 1 && first && (
                <div className="mb-8 border-b border-line pb-8">
                  <StoryCard n={first} size="lg" showExcerpt />
                </div>
              )}
              <div>{(page === 1 ? rest : items).map((n) => <RowCard key={n.id} n={n} showExcerpt />)}</div>
            </>
          )}
          <Pagination page={page} pages={pages} href={href} />
        </div>
        <aside className="lg:col-span-4">
          <Sidebar />
        </aside>
      </div>
    </div>
  );
}

export function ListingHeader({ kicker, title, description, children }: { kicker?: string; title: string; description?: string | null; children?: React.ReactNode }) {
  return (
    <header className="mb-8 border-b border-line pb-6">
      {kicker && <div className="text-sm font-bold uppercase tracking-wider text-brand">{kicker}</div>}
      <h1 className="headline mt-1 text-[2rem] sm:text-[2.4rem]">{title}</h1>
      {description && <p className="mt-2 max-w-3xl text-[1.05rem] text-muted">{description}</p>}
      {children}
    </header>
  );
}
