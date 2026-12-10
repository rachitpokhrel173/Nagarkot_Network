"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Copy, ExternalLink, Eye, MoreHorizontal, Pencil, Share2, Zap, Star } from "lucide-react";
import { bulkNews, deleteNews, duplicateNews, setNewsStatus, toggleNewsFlag, type BulkAction } from "@/app/admin/_actions/news";
import { retryFacebook, shareToFacebook } from "@/app/admin/_actions/facebook";
import { STATUS_LABEL, STATUS_STYLE, type NewsStatus } from "@/lib/roles";
import { newsPath } from "@/lib/format";
import { ConfirmButton, Notice, Spinner, useAction } from "./ui";

export type NewsRow = {
  id: number;
  slug: string | null;
  title: string;
  status: NewsStatus;
  image_url: string | null;
  views: number;
  published_at: string | null;
  updated_at: string;
  is_breaking: boolean;
  is_featured: boolean;
  author_name: string | null;
  source: string | null;
  category: { id: number; name: string } | null;
  fb: { status: string; fb_post_url: string | null; last_error: string | null } | null;
};

type Perms = { publish: boolean; delete: boolean; flags: boolean; facebook: boolean; create: boolean };

const FB: Record<string, [string, string]> = {
  pending: ["Pending", "bg-amber-100 text-amber-800"],
  publishing: ["Publishing", "bg-sky-100 text-sky-800"],
  published: ["Published", "bg-blue-100 text-blue-800"],
  failed: ["Failed", "bg-red-100 text-red-700"],
};

const fmt = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Kathmandu", day: "numeric", month: "short", year: "2-digit", hour: "2-digit", minute: "2-digit" }) : "—";

export function NewsTable({ rows, perms }: { rows: NewsRow[]; perms: Perms }) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [bulk, setBulk] = useState<BulkAction | "">("");
  const { pending, result, run } = useAction();
  const allOn = rows.length > 0 && rows.every((r) => selected.has(r.id));
  const toggle = (id: number) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const canBulk = perms.publish || perms.flags || perms.delete;

  const bulkOptions: { value: BulkAction; label: string; show: boolean }[] = [
    { value: "publish", label: "Publish", show: perms.publish },
    { value: "unpublish", label: "Unpublish (back to draft)", show: perms.publish },
    { value: "archive", label: "Archive", show: perms.publish },
    { value: "breaking_on", label: "Mark breaking", show: perms.flags },
    { value: "breaking_off", label: "Remove breaking", show: perms.flags },
    { value: "featured_on", label: "Mark featured", show: perms.flags },
    { value: "featured_off", label: "Remove featured", show: perms.flags },
    { value: "delete", label: "Delete permanently", show: perms.delete },
  ];

  const selectAll = () => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)));
  const editHref = (r: NewsRow) => `/admin/news/${r.id}`;
  const when = (r: NewsRow) => (r.status === "published" || r.status === "scheduled" ? fmt(r.published_at) : `Updated ${fmt(r.updated_at)}`);

  return (
    <div className="space-y-3">
      <Notice result={result} />
      {canBulk && selected.size > 0 && (
        <div className="sticky top-16 z-30 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white px-3 py-2.5 text-sm shadow-lg lg:static lg:rounded-lg lg:py-2 lg:shadow-none">
          <strong className="whitespace-nowrap">{selected.size} selected</strong>
          <select className="input h-10 min-w-0 flex-1 py-1 sm:w-auto sm:flex-none lg:h-9" value={bulk} onChange={(e) => setBulk(e.target.value as BulkAction)} aria-label="Bulk action">
            <option value="">Choose action…</option>
            {bulkOptions.filter((o) => o.show).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
          <div className="flex items-center gap-2">
            {bulk === "delete" ? (
              <ConfirmButton question={`Delete ${selected.size} article(s) forever?`} onConfirm={() => run(() => bulkNews([...selected], "delete"), { onOk: () => setSelected(new Set()) })}>
                Apply
              </ConfirmButton>
            ) : (
              <button type="button" className="btn btn-sm" disabled={!bulk || pending} onClick={() => bulk && run(() => bulkNews([...selected], bulk), { onOk: () => setSelected(new Set()) })}>
                {pending ? <Spinner /> : "Apply"}
              </button>
            )}
            <button type="button" className="btn-ghost btn-sm" onClick={() => setSelected(new Set())}>Clear</button>
          </div>
        </div>
      )}

      {/* phones and tablets: one card per article */}
      <div className="card overflow-hidden lg:hidden">
        {canBulk && rows.length > 0 && (
          <label className="flex min-h-11 cursor-pointer items-center gap-3 border-b border-line bg-[#fafbfc] px-4 text-xs font-bold uppercase tracking-wide text-muted">
            <input type="checkbox" checked={allOn} onChange={selectAll} />
            Select all
          </label>
        )}
        {rows.length === 0 && <p className="px-4 py-14 text-center text-sm text-muted">No articles match these filters.</p>}
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <li key={r.id} className={`flex gap-3 px-4 py-3.5 ${selected.has(r.id) ? "bg-brand-soft/50" : ""}`}>
              {canBulk && (
                <label className="-my-2 -ml-2 flex shrink-0 cursor-pointer items-start py-2 pl-2 pr-1 pt-3">
                  <input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} />
                </label>
              )}
              <Link href={editHref(r)} className="shrink-0" tabIndex={-1} aria-hidden="true">
                <Thumb src={r.image_url} className="h-16 w-20 rounded-lg" />
              </Link>
              <div className="min-w-0 flex-1">
                <Link href={editHref(r)} className="line-clamp-3 font-[family-name:var(--font-head)] text-[0.98rem] font-semibold leading-snug text-ink active:text-brand">{r.title}</Link>
                <Meta r={r} />
                <div className="mt-1.5 flex flex-wrap gap-1">
                  <StatusBadges r={r} />
                </div>
                <div className="mt-1 flex items-center justify-between gap-2">
                  <span className="min-w-0 truncate text-xs text-muted">
                    <span className="tabular-nums">{r.views.toLocaleString("en-IN")}</span> views · {when(r)}
                  </span>
                  <RowMenu row={r} perms={perms} compact />
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>

      {/* desktop: table */}
      <div className="card hidden overflow-x-auto lg:block">
        <table className="table">
          <thead>
            <tr>
              {canBulk && (
                <th className="w-8">
                  <input type="checkbox" aria-label="Select all" checked={allOn} onChange={selectAll} />
                </th>
              )}
              <th className="w-16"><span className="sr-only">Image</span></th>
              <th>Headline</th>
              <th>Status</th>
              <th className="text-right">Views</th>
              <th>Date</th>
              <th><span className="sr-only">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 && (
              <tr><td colSpan={7} className="!py-14 text-center text-sm text-muted">No articles match these filters.</td></tr>
            )}
            {rows.map((r) => (
              <tr key={r.id} className={selected.has(r.id) ? "bg-brand-soft/40" : undefined}>
                {canBulk && (
                  <td><input type="checkbox" aria-label={`Select ${r.title}`} checked={selected.has(r.id)} onChange={() => toggle(r.id)} /></td>
                )}
                <td><Thumb src={r.image_url} className="h-10 w-14 rounded" /></td>
                <td className="min-w-[260px] max-w-xl">
                  <Link href={editHref(r)} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-brand">{r.title}</Link>
                  <Meta r={r} />
                </td>
                <td>
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadges r={r} />
                  </div>
                </td>
                <td className="text-right tabular-nums">{r.views.toLocaleString("en-IN")}</td>
                <td className="whitespace-nowrap text-xs text-muted">
                  {r.status === "published" || r.status === "scheduled" ? fmt(r.published_at) : <>Updated<br />{fmt(r.updated_at)}</>}
                </td>
                <td><RowMenu row={r} perms={perms} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Thumb({ src, className }: { src: string | null; className: string }) {
  // Thumbnails come from many hosts (legacy posts); a plain img avoids optimiser config per host.
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" loading="lazy" className={`${className} bg-surface object-cover`} /> : <span className={`${className} block bg-surface`} />;
}

function Meta({ r }: { r: NewsRow }) {
  return (
    <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
      {r.category && <span>{r.category.name}</span>}
      {r.author_name && <span>· {r.author_name}</span>}
      {r.source === "facebook" && <span className="badge bg-slate-100 text-slate-600">from Facebook</span>}
      {r.is_breaking && <span className="badge bg-red-100 text-red-700"><Zap className="h-3 w-3" /> Breaking</span>}
      {r.is_featured && <span className="badge bg-amber-100 text-amber-800"><Star className="h-3 w-3" /> Featured</span>}
    </div>
  );
}

function StatusBadges({ r }: { r: NewsRow }) {
  return (
    <>
      <span className={`badge ${STATUS_STYLE[r.status]}`}>{STATUS_LABEL[r.status] ?? r.status}</span>
      {r.fb ? (
        r.fb.fb_post_url ? (
          <a href={r.fb.fb_post_url} target="_blank" rel="noopener noreferrer" className={`badge ${FB[r.fb.status]?.[1]}`}>FB: {FB[r.fb.status]?.[0]} ↗</a>
        ) : (
          <span title={r.fb.last_error ?? undefined} className={`badge ${FB[r.fb.status]?.[1] ?? ""}`}>FB: {FB[r.fb.status]?.[0] ?? r.fb.status}</span>
        )
      ) : (
        r.status === "published" && <span className="badge bg-slate-100 text-slate-500">FB: Not shared</span>
      )}
    </>
  );
}

/** compact: phone cards, where tapping the headline already opens the editor, so no separate pencil. */
function RowMenu({ row, perms, compact = false }: { row: NewsRow; perms: Perms; compact?: boolean }) {
  // The table scrolls sideways, which clips anything positioned inside it, so the menu is placed
  // with `fixed` coordinates taken from the button, opening upwards when there is no room below.
  const [pos, setPos] = useState<React.CSSProperties | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const open = pos !== null;
  const setOpen = (v: boolean) => { if (!v) setPos(null); };
  const toggleMenu = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (open) return setPos(null);
    const r = e.currentTarget.getBoundingClientRect();
    const right = Math.max(8, window.innerWidth - r.right);
    setPos(window.innerHeight - r.bottom < 380 && r.top > window.innerHeight - r.bottom
      ? { right, bottom: window.innerHeight - r.top + 4 }
      : { right, top: r.bottom + 4 });
  };
  useEffect(() => {
    if (!open) return;
    const close = (e: Event) => { if (!(e.target instanceof Node && menuRef.current?.contains(e.target))) setPos(null); };
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => { window.removeEventListener("scroll", close, true); window.removeEventListener("resize", close); };
  }, [open]);
  const { pending, result, run } = useAction();
  const router = useRouter();
  const live = (row.status === "published" || row.status === "scheduled") && row.published_at && new Date(row.published_at) <= new Date();

  return (
    <div className="relative flex items-center justify-end gap-1">
      {!compact && <Link href={`/admin/news/${row.id}`} className="btn-ghost btn-sm" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>}
      <button type="button" className="btn-ghost btn-sm" aria-label="More actions" aria-expanded={open} onClick={toggleMenu}>
        {pending ? <Spinner /> : <MoreHorizontal className="h-4 w-4" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-50" onClick={() => setOpen(false)} />
          <div ref={menuRef} style={pos} className="fixed z-[60] max-h-[70vh] w-56 overflow-y-auto rounded-lg border border-line bg-white p-1.5 text-sm shadow-xl" role="menu">
            {compact && <Link href={`/admin/news/${row.id}`} className="menu-item"><Pencil className="h-4 w-4" /> Edit article</Link>}
            {live && row.slug ? (
              <a href={newsPath({ slug: row.slug, id: row.id })} target="_blank" rel="noopener" className="menu-item"><ExternalLink className="h-4 w-4" /> View on site</a>
            ) : (
              <a href={`/admin/news/${row.id}/preview`} target="_blank" className="menu-item"><Eye className="h-4 w-4" /> Preview</a>
            )}
            {perms.create && (
              <button type="button" className="menu-item" onClick={() => run(() => duplicateNews(row.id), { onOk: (r) => router.push(`/admin/news/${r.id}`) })}>
                <Copy className="h-4 w-4" /> Duplicate as draft
              </button>
            )}
            {perms.publish && row.status !== "published" && row.status !== "scheduled" && (
              <button type="button" className="menu-item" onClick={() => run(() => setNewsStatus(row.id, "published"))}>Publish now</button>
            )}
            {perms.publish && (row.status === "published" || row.status === "scheduled") && (
              <button type="button" className="menu-item" onClick={() => run(() => setNewsStatus(row.id, "draft"))}>Unpublish</button>
            )}
            {perms.flags && (
              <>
                <button type="button" className="menu-item" onClick={() => run(() => toggleNewsFlag(row.id, "is_breaking", !row.is_breaking))}>{row.is_breaking ? "Remove breaking" : "Mark breaking"}</button>
                <button type="button" className="menu-item" onClick={() => run(() => toggleNewsFlag(row.id, "is_featured", !row.is_featured))}>{row.is_featured ? "Remove featured" : "Mark featured"}</button>
              </>
            )}
            {perms.facebook && live && (!row.fb || row.fb.status === "failed") && (
              <button type="button" className="menu-item" onClick={() => run(() => (row.fb?.status === "failed" ? retryFacebook(row.id) : shareToFacebook(row.id)))}>
                <Share2 className="h-4 w-4" /> {row.fb?.status === "failed" ? "Retry Facebook share" : "Share to Facebook"}
              </button>
            )}
            {perms.publish && row.status !== "archived" && (
              <button type="button" className="menu-item" onClick={() => run(() => setNewsStatus(row.id, "archived"))}>Archive (hide from site)</button>
            )}
            {perms.delete && (
              <div className="mt-1 border-t border-line pt-1.5">
                <ConfirmButton className="menu-item text-red-700" question="Delete forever?" onConfirm={() => run(() => deleteNews(row.id))}>
                  Delete permanently…
                </ConfirmButton>
              </div>
            )}
          </div>
        </>
      )}
      {result && !result.ok && (
        <div className="fixed inset-x-4 bottom-20 z-[60] shadow-lg lg:absolute lg:inset-x-auto lg:bottom-auto lg:right-0 lg:top-10 lg:z-30 lg:w-72 lg:shadow-none"><Notice result={result} sticky /></div>
      )}
    </div>
  );
}
