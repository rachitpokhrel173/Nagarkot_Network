"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";

type Item = { href: string; label: string };

/** Navigation with the current section highlighted (reads the URL, so it renders inside <Suspense>). */
export function NavLinks({ items }: { items: Item[] }) {
  return <NavLinkList items={items} path={usePathname()} />;
}

/** The same links without a highlight: prerendered fallback while the URL is read. */
export function NavLinkList({ items, path = "" }: { items: Item[]; path?: string }) {
  return (
    <div className="no-scrollbar flex min-w-0 flex-1 items-center overflow-x-auto">
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path === i.href || path.startsWith(i.href + "/");
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={`relative whitespace-nowrap px-3 py-3.5 text-[0.98rem] font-semibold transition-colors hover:text-brand ${
              active ? "text-brand after:absolute after:inset-x-3 after:bottom-0 after:h-[3px] after:bg-brand" : "text-ink"
            }`}
          >
            {i.label}
          </Link>
        );
      })}
    </div>
  );
}
