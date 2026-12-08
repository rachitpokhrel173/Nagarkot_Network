"use client";
import { useCallback, useEffect, useState, useTransition } from "react";
import { Copy, Search } from "lucide-react";
import { deleteMedia, listMedia, updateMedia, type MediaItem } from "@/app/admin/_actions/content";
import { formatBytes } from "@/lib/format";
import { UploadZone } from "./MediaPicker";
import { ConfirmButton, Notice, Spinner } from "./ui";

export function MediaLibrary({ meId, canManageAll }: { meId: string; canManageAll: boolean }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [folders, setFolders] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [folder, setFolder] = useState("");
  const [mine, setMine] = useState(false);
  const [loading, startLoading] = useTransition();
  const [selected, setSelected] = useState<MediaItem | null>(null);

  const load = useCallback((p: number) => {
    startLoading(async () => {
      const r = await listMedia({ page: p, q, folder, mine });
      setItems((prev) => (p === 1 ? r.items : [...prev, ...r.items]));
      setTotal(r.total);
      setFolders(r.folders);
      setPage(p);
    });
  }, [q, folder, mine]);

  useEffect(() => {
    const t = setTimeout(() => load(1), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [load, q]);

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="space-y-4">
        <UploadZone folder={folder || "general"} onUploaded={(added) => { setItems((prev) => [...added, ...prev]); setTotal((t) => t + added.length); setSelected(added[0] ?? null); }} />
        <div className="flex flex-wrap gap-2">
          <label className="relative min-w-[200px] flex-1">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search file name, alt text, caption…" className="input pl-9" />
          </label>
          <select value={folder} onChange={(e) => setFolder(e.target.value)} className="input w-auto" aria-label="Folder">
            <option value="">All folders</option>
            {folders.map((f) => <option key={f} value={f}>{f}</option>)}
          </select>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} /> Only mine</label>
        </div>
        <p className="text-xs text-muted">{total.toLocaleString("en-IN")} file{total === 1 ? "" : "s"}</p>
        {!loading && items.length === 0 && <p className="py-10 text-center text-sm text-muted">No images here yet.</p>}
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-6">
          {items.map((m) => (
            <li key={m.id}>
              <button type="button" onClick={() => setSelected(m)} className={`block w-full overflow-hidden rounded-lg border-2 text-left ${selected?.id === m.id ? "border-brand" : "border-transparent"}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={m.url} alt={m.alt_text ?? ""} loading="lazy" className="aspect-[4/3] w-full bg-surface object-cover" />
                <span className="flex items-center justify-between gap-1 bg-white px-2 py-1 text-[11px] text-muted">
                  <span className="truncate">{m.width}×{m.height}</span>
                  {!m.alt_text && <span className="rounded bg-amber-100 px-1 text-amber-800">no alt</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
        {loading && <p className="flex justify-center"><Spinner /></p>}
        {!loading && items.length < total && <div className="text-center"><button type="button" className="btn" onClick={() => load(page + 1)}>Load more</button></div>}
      </div>
      <div>
        {selected ? (
          <MediaDetails
            key={selected.id}
            item={selected}
            canEdit={canManageAll || selected.uploaded_by === meId}
            onSaved={(m) => { setItems((xs) => xs.map((x) => (x.id === m.id ? m : x))); setSelected(m); }}
            onDeleted={(id) => { setItems((xs) => xs.filter((x) => x.id !== id)); setTotal((t) => t - 1); setSelected(null); }}
          />
        ) : (
          <div className="card p-5 text-sm text-muted">Select an image to see its details, copy its address, or edit its alt text and caption.</div>
        )}
      </div>
    </div>
  );
}

function MediaDetails({ item, canEdit, onSaved, onDeleted }: { item: MediaItem; canEdit: boolean; onSaved: (m: MediaItem) => void; onDeleted: (id: number) => void }) {
  const [alt, setAlt] = useState(item.alt_text ?? "");
  const [caption, setCaption] = useState(item.caption ?? "");
  const [result, setResult] = useState<{ ok: boolean; message: string; code?: string } | null>(null);
  const [busy, start] = useTransition();
  const [copied, setCopied] = useState(false);
  return (
    <div className="card space-y-3 p-5 xl:sticky xl:top-4">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={item.url} alt={item.alt_text ?? ""} className="w-full rounded-lg bg-surface" />
      <dl className="grid grid-cols-2 gap-1 text-xs text-muted">
        <dt>Size</dt><dd className="text-right">{item.width}×{item.height} · {formatBytes(item.size_bytes)}</dd>
        <dt>Uploaded</dt><dd className="text-right">{new Date(item.created_at).toLocaleDateString("en-GB", { timeZone: "Asia/Kathmandu" })}</dd>
        <dt>Folder</dt><dd className="text-right">{item.folder}</dd>
      </dl>
      <button type="button" className="btn btn-sm w-full" onClick={() => navigator.clipboard.writeText(item.url).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); })}>
        <Copy className="h-4 w-4" /> {copied ? "Copied" : "Copy image address"}
      </button>
      <Notice result={result} />
      <label className="block"><span className="label">Alt text</span><textarea rows={2} disabled={!canEdit} value={alt} onChange={(e) => setAlt(e.target.value)} className="input" maxLength={300} placeholder="What does the photo show?" /></label>
      <label className="block"><span className="label">Caption / credit</span><input disabled={!canEdit} value={caption} onChange={(e) => setCaption(e.target.value)} className="input" maxLength={400} /></label>
      {canEdit && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn-primary btn-sm"
            disabled={busy}
            onClick={() => start(async () => {
              const r = await updateMedia(item.id, { alt_text: alt, caption });
              setResult(r);
              if (r.ok) onSaved({ ...item, alt_text: alt || null, caption: caption || null });
            })}
          >
            {busy ? <Spinner /> : null} Save
          </button>
          {result?.code === "in_use" ? (
            <ConfirmButton question="Delete anyway? Those articles will show a broken image." confirmLabel="Delete anyway" onConfirm={() => start(async () => { const r = await deleteMedia(item.id, true); setResult(r); if (r.ok) onDeleted(item.id); })}>
              Delete anyway…
            </ConfirmButton>
          ) : (
            <ConfirmButton question="Delete this file?" onConfirm={() => start(async () => { const r = await deleteMedia(item.id); setResult(r); if (r.ok) onDeleted(item.id); })}>
              Delete…
            </ConfirmButton>
          )}
        </div>
      )}
    </div>
  );
}
