"use client";
import { Menu, Search } from "lucide-react";

/** Masthead shortcuts: they open the same search overlay and menu drawer as the sticky bar (HeaderControls). */
const open = (what: "search" | "menu") => document.dispatchEvent(new CustomEvent(`nn-open-${what}`));

export function MastheadMenuButton() {
  return (
    <button type="button" onClick={() => open("menu")} aria-label="मेनु खोल्नुहोस्" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-navy transition-colors hover:bg-navy-soft">
      <Menu className="h-6 w-6" />
    </button>
  );
}

export function MastheadSearchButton() {
  return (
    <button type="button" onClick={() => open("search")} aria-label="खोज्नुहोस्" className="grid h-10 w-10 shrink-0 place-items-center rounded-full border border-line bg-white text-ink shadow-sm transition-colors hover:border-navy hover:bg-navy hover:text-white">
      <Search className="h-[18px] w-[18px]" />
    </button>
  );
}
