"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { House } from "lucide-react";

type Item = { href: string; label: string };

/** Navigation with the current section highlighted (reads the URL, so it renders inside <Suspense>). */
export function NavLinks({ items }: { items: Item[] }) {
  return <NavLinkList items={items} path={usePathname()} />;
}

/** The same links without a highlight: prerendered fallback while the URL is read. */
export function NavLinkList({ items, path = "" }: { items: Item[]; path?: string }) {
  return (
    <div className="no-scrollbar flex min-w-0 flex-1 items-center overflow-x-auto overflow-y-hidden">
      {items.map((i) => {
        const active = i.href === "/" ? path === "/" : path === i.href || path.startsWith(i.href + "/");
        return (
          <Link
            key={i.href}
            href={i.href}
            aria-current={active ? "page" : undefined}
            className={`relative flex items-center whitespace-nowrap px-3 py-3.5 text-[0.98rem] font-semibold transition-colors hover:bg-navy-dark hover:text-white ${
              active ? "bg-navy-dark text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-brand" : "text-white/85"
            }`}
          >
            {i.href === "/" ? (
              <>
                <House className="h-5 w-5" aria-hidden />
                <span className="sr-only">{i.label}</span>
              </>
            ) : (
              i.label
            )}
          </Link>
        );
      })}
    </div>
  );
}
