"use client";
import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Clock, Search, X } from "lucide-react";

const KEY = "nn-recent-searches";

export function readRecent(): string[] {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(v) ? v.filter((x) => typeof x === "string").slice(0, 6) : [];
  } catch {
    return [];
  }
}
export function rememberSearch(q: string) {
  const t = q.trim();
  if (t.length < 2) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([t, ...readRecent().filter((x) => x !== t)].slice(0, 6)));
  } catch {}
}

type Suggestion = { title: string; href: string };

/** Search input with live suggestions and recent searches. Used in the header overlay and on /search. */
export function SearchBox({ initial = "", autoFocus = false, onDone }: { initial?: string; autoFocus?: boolean; onDone?: () => void }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [items, setItems] = useState<Suggestion[]>([]);
  const [recent, setRecent] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const listId = useId();
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    const t = q.trim();
    if (t.length < 2) return; // nothing to fetch; stale suggestions are hidden below
    const timer = setTimeout(async () => {
      abort.current?.abort();
      const ctl = new AbortController();
      abort.current = ctl;
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(t)}`, { signal: ctl.signal });
        if (res.ok) setItems((await res.json()).items ?? []);
      } catch {}
    }, 220);
    return () => clearTimeout(timer);
  }, [q]);

  function go(term: string) {
    const t = term.trim();
    if (t.length < 2) return;
    rememberSearch(t);
    setOpen(false);
    onDone?.();
    router.push(`/search?q=${encodeURIComponent(t)}`);
  }

  const showRecent = q.trim().length < 2 && recent.length > 0;
  const options: { label: string; href?: string; term?: string }[] = showRecent
    ? recent.map((r) => ({ label: r, term: r }))
    : q.trim().length >= 2
      ? items.map((s) => ({ label: s.title, href: s.href }))
      : [];

  return (
    <div className="relative">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && options[active]) {
            const o = options[active];
            if (o.href) {
              setOpen(false);
              onDone?.();
              router.push(o.href);
            } else go(o.term!);
          } else go(q);
        }}
        className="flex items-center rounded-lg border border-line bg-white focus-within:border-ink"
      >
        <Search className="ml-3 h-5 w-5 shrink-0 text-muted" aria-hidden />
        <input
          type="search"
          name="q"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onFocus={() => {
            setRecent(readRecent()); // localStorage is read on demand, never during render
            setOpen(true);
          }}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((a) => Math.min(a + 1, options.length - 1));
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((a) => Math.max(a - 1, -1));
            } else if (e.key === "Escape") setOpen(false);
          }}
          placeholder="समाचार, विषय वा लेखक खोज्नुहोस्…"
          aria-label="समाचार खोज्नुहोस्"
          role="combobox"
          aria-expanded={open && options.length > 0}
          aria-controls={listId}
          aria-autocomplete="list"
          autoComplete="off"
          maxLength={80}
          className="min-w-0 flex-1 bg-transparent px-3 py-3 text-base outline-none"
        />
        {q && (
          <button type="button" onClick={() => setQ("")} aria-label="खाली गर्नुहोस्" className="p-2 text-muted hover:text-ink">
            <X className="h-4 w-4" />
          </button>
        )}
        <button className="m-1 rounded-md bg-brand px-4 py-2 font-semibold text-white hover:bg-brand-dark">खोज</button>
      </form>

      {open && options.length > 0 && (
        <ul id={listId} role="listbox" className="absolute z-50 mt-1 w-full overflow-hidden rounded-lg border border-line bg-white shadow-lg">
          {showRecent && <li className="px-4 pt-3 pb-1 text-xs font-semibold text-muted">हालका खोजहरू</li>}
          {options.map((o, i) => (
            <li key={o.label + i} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => {
                  if (o.href) {
                    setOpen(false);
                    onDone?.();
                    router.push(o.href);
                  } else go(o.term!);
                }}
                className={`flex w-full items-start gap-2 px-4 py-2.5 text-left text-[0.95rem] hover:bg-surface ${i === active ? "bg-surface" : ""}`}
              >
                {showRecent ? <Clock className="mt-1 h-4 w-4 shrink-0 text-muted" /> : <Search className="mt-1 h-4 w-4 shrink-0 text-muted" />}
                <span className="line-clamp-2">{o.label}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
