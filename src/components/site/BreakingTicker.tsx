import Link from "next/link";
import { getFlagged } from "@/lib/queries";
import { newsPath } from "@/lib/format";

/** Breaking-news ticker: live articles an editor marked "Breaking". Hidden when there are none. */
export async function BreakingTicker() {
  const items = await getFlagged("is_breaking", 8);
  if (!items.length) return null;
  const list = (hidden: boolean) =>
    items.map((n) => (
      <Link
        key={`${hidden}-${n.id}`}
        href={newsPath(n)}
        tabIndex={hidden ? -1 : undefined}
        className="inline-flex items-center gap-3 pr-10 font-semibold text-ink hover:text-brand"
      >
        <span className="h-1.5 w-1.5 rounded-full bg-brand" aria-hidden />
        {n.title}
      </Link>
    ));
  return (
    <section aria-label="ब्रेकिङ न्युज" className="border-b border-line bg-white">
      <div className="mx-auto flex h-11 max-w-7xl items-stretch px-4">
        <div className="flex shrink-0 items-center gap-2 bg-brand px-3 text-[0.82rem] font-extrabold uppercase tracking-wide text-white sm:px-4">
          <span className="live-dot h-2 w-2 rounded-full bg-white" aria-hidden />
          <span className="hidden sm:inline">Breaking News</span>
          <span className="sm:hidden">ब्रेकिङ</span>
        </div>
        <div className="relative flex min-w-0 flex-1 items-center overflow-hidden">
          <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-white to-transparent" />
          <div className="ticker flex whitespace-nowrap pl-4 text-[0.95rem]" style={{ ["--ticker-duration" as string]: `${Math.max(25, items.length * 9)}s` }}>
            {list(false)}
            <span aria-hidden className="flex">{list(true)}</span>
          </div>
        </div>
      </div>
    </section>
  );
}
