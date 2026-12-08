"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { usePathname } from "next/navigation";
import { Menu, Search, X } from "lucide-react";
import { SearchBox } from "./SearchBox";

type Cat = { slug: string; name: string };

function useLockScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && document.dispatchEvent(new CustomEvent("nn-close"));
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [locked]);
}

/** Search overlay + mobile drawer, rendered inside the sticky nav bar */
export function HeaderControls({ categories, pages }: { categories: Cat[]; pages: { href: string; label: string }[] }) {
  const [search, setSearch] = useState(false);
  const [menu, setMenu] = useState(false);
  const path = usePathname();
  useLockScroll(search || menu);
  useEffect(() => {
    const close = () => {
      setSearch(false);
      setMenu(false);
    };
    const openSearch = () => setSearch(true);
    const openMenu = () => setMenu(true);
    document.addEventListener("nn-close", close);
    document.addEventListener("nn-open-search", openSearch);
    document.addEventListener("nn-open-menu", openMenu);
    return () => {
      document.removeEventListener("nn-close", close);
      document.removeEventListener("nn-open-search", openSearch);
      document.removeEventListener("nn-open-menu", openMenu);
    };
  }, []);
  // close on navigation
  const [lastPath, setLastPath] = useState(path);
  if (path !== lastPath) {
    setLastPath(path);
    setSearch(false);
    setMenu(false);
  }

  return (
    <>
      <button onClick={() => setSearch(true)} aria-label="खोज्नुहोस्" className="grid h-11 w-11 shrink-0 place-items-center text-white/90 hover:bg-navy-dark hover:text-white">
        <Search className="h-5 w-5" />
      </button>
      <button onClick={() => setMenu(true)} aria-label="मेनु खोल्नुहोस्" className="grid h-11 w-11 shrink-0 place-items-center text-white/90 hover:bg-navy-dark hover:text-white">
        <Menu className="h-6 w-6" />
      </button>

      {search && createPortal(
        <div className="fixed inset-0 z-[60] bg-ink/60 backdrop-blur-[2px]" onClick={() => setSearch(false)} role="dialog" aria-modal="true" aria-label="खोज">
          <div className="bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="mx-auto flex max-w-3xl items-start gap-3 px-4 py-6">
              <div className="flex-1">
                <SearchBox autoFocus onDone={() => setSearch(false)} />
              </div>
              <button onClick={() => setSearch(false)} aria-label="बन्द गर्नुहोस्" className="mt-2 grid h-9 w-9 place-items-center rounded-full hover:bg-surface">
                <X className="h-5 w-5" />
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {menu && createPortal(
        <div className="fixed inset-0 z-[60] bg-ink/60" onClick={() => setMenu(false)} role="dialog" aria-modal="true" aria-label="मेनु">
          <nav className="absolute inset-y-0 left-0 flex w-[min(20rem,88vw)] flex-col bg-white shadow-xl" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <span className="headline text-lg">समाचार वर्गहरू</span>
              <button onClick={() => setMenu(false)} aria-label="बन्द गर्नुहोस्" className="grid h-9 w-9 place-items-center rounded-full hover:bg-surface">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-3">
              <Link href="/" className={`block border-b border-line py-3 font-semibold ${path === "/" ? "text-brand" : ""}`}>गृहपृष्ठ</Link>
              <Link href="/latest" className="block border-b border-line py-3 font-semibold">ताजा समाचार</Link>
              {categories.map((c) => (
                <Link key={c.slug} href={`/category/${c.slug}`} className={`block border-b border-line py-3 font-semibold ${path === `/category/${c.slug}` ? "text-brand" : ""}`}>
                  {c.name}
                </Link>
              ))}
              <div className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 text-sm text-muted">
                {pages.map((p) => (
                  <Link key={p.href} href={p.href} className="py-1 hover:text-brand">{p.label}</Link>
                ))}
              </div>
            </div>
          </nav>
        </div>,
        document.body,
      )}
    </>
  );
}

/** Prerendered stand-in with the same footprint; the interactive controls replace it on load. */
export function HeaderControlsFallback() {
  return (
    <>
      <Link href="/search" aria-label="खोज्नुहोस्" className="grid h-11 w-11 shrink-0 place-items-center text-white/90 hover:bg-navy-dark hover:text-white">
        <Search className="h-5 w-5" />
      </Link>
      <span aria-hidden className="grid h-11 w-11 shrink-0 place-items-center text-white/90">
        <Menu className="h-6 w-6" />
      </span>
    </>
  );
}
