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

  return (
    <div className="space-y-3">
      <Notice result={result} />
      {canBulk && selected.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-lg border border-line bg-white px-3 py-2 text-sm">
          <strong>{selected.size} selected</strong>
          <select className="input h-9 w-auto py-1" value={bulk} onChange={(e) => setBulk(e.target.value as BulkAction)} aria-label="Bulk action">
            <option value="">Choose action…</option>
            {bulkOptions.filter((o) => o.show).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
          </select>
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
      )}

      <div className="card overflow-x-auto">
        <table className="table">
          <thead>
            <tr>
              {canBulk && (
                <th className="w-8">
                  <input type="checkbox" aria-label="Select all" checked={allOn} onChange={() => setSelected(allOn ? new Set() : new Set(rows.map((r) => r.id)))} />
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
                <td>
                  {r.image_url ? (
                    // Thumbnails come from many hosts (legacy posts); a plain img avoids optimiser config per host.
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={r.image_url} alt="" loading="lazy" className="h-10 w-14 rounded object-cover" />
                  ) : (
                    <span className="block h-10 w-14 rounded bg-surface" />
                  )}
                </td>
                <td className="min-w-[260px] max-w-xl">
                  <Link href={`/admin/news/${r.id}`} className="line-clamp-2 font-semibold leading-snug text-ink hover:text-brand">{r.title}</Link>
                  <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                    {r.category && <span>{r.category.name}</span>}
                    {r.author_name && <span>· {r.author_name}</span>}
                    {r.source === "facebook" && <span className="badge bg-slate-100 text-slate-600">from Facebook</span>}
                    {r.is_breaking && <span className="badge bg-red-100 text-red-700"><Zap className="h-3 w-3" /> Breaking</span>}
                    {r.is_featured && <span className="badge bg-amber-100 text-amber-800"><Star className="h-3 w-3" /> Featured</span>}
                  </div>
                </td>
                <td>
                  <div className="flex flex-col items-start gap-1">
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

function RowMenu({ row, perms }: { row: NewsRow; perms: Perms }) {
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
      <Link href={`/admin/news/${row.id}`} className="btn-ghost btn-sm" aria-label="Edit"><Pencil className="h-4 w-4" /></Link>
      <button type="button" className="btn-ghost btn-sm" aria-label="More actions" aria-expanded={open} onClick={toggleMenu}>
        {pending ? <Spinner /> : <MoreHorizontal className="h-4 w-4" />}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div ref={menuRef} style={pos} className="fixed z-20 max-h-[70vh] w-56 overflow-y-auto rounded-lg border border-line bg-white p-1.5 text-sm shadow-xl" role="menu">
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
        <div className="absolute right-0 top-9 z-30 w-72"><Notice result={result} /></div>
      )}
    </div>
  );
}
