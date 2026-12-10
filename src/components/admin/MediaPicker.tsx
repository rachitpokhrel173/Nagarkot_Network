"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { ImagePlus, Search, Upload, X } from "lucide-react";
import { listMedia, type MediaItem } from "@/app/admin/_actions/content";
import { formatBytes } from "@/lib/format";
import { Spinner } from "./ui";

export type UploadResult = { ok: boolean; name: string; error?: string; item?: MediaItem };

// The hosting (Vercel) rejects request bodies over 4.5 MB before our code runs, so each image is sent
// in its own request, and large photos are scaled down in the browser first. The server still decodes,
// validates and re-encodes every file; this step only makes big phone photos fit.
const SEND_LIMIT = 4 * 1024 * 1024;
const CLIENT_MAX_SIDE = 2560;

async function shrinkForUpload(file: File): Promise<File> {
  if (file.size <= SEND_LIMIT || file.type === "image/gif") return file;
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, CLIENT_MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    for (const quality of [0.88, 0.8, 0.7]) {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/jpeg", quality));
      if (blob && blob.size <= SEND_LIMIT) return new File([blob], file.name.replace(/\.[^.]+$/, "") + ".jpg", { type: "image/jpeg" });
    }
  } catch {
    // The browser can't decode this format (e.g. HEIC outside Safari): send it as it is.
  }
  return file;
}

async function uploadOne(file: File, folder: string): Promise<UploadResult> {
  const ready = await shrinkForUpload(file);
  if (ready.size > 4.4 * 1024 * 1024) return { ok: false, name: file.name, error: "The image is too large (over 4 MB) and could not be reduced. Save it as a smaller JPEG and try again." };
  const form = new FormData();
  form.set("folder", folder);
  form.append("files", ready);
  try {
    const res = await fetch("/api/admin/media", { method: "POST", body: form });
    const body = (await res.json().catch(() => null)) as { results?: UploadResult[]; error?: string } | null;
    if (res.status === 413) return { ok: false, name: file.name, error: "The image is too large to upload. Save it as a smaller JPEG and try again." };
    if (!res.ok || !body?.results?.[0]) return { ok: false, name: file.name, error: body?.error ?? `Upload failed (${res.status}).` };
    return { ...body.results[0], name: file.name };
  } catch {
    return { ok: false, name: file.name, error: "Network error. Check the connection and try again." };
  }
}

/** Uploads through the server (validated + converted there), one file per request. */
export async function uploadImages(files: File[], folder = "news"): Promise<UploadResult[]> {
  const results: UploadResult[] = [];
  for (const f of files) results.push(await uploadOne(f, folder));
  return results;
}

/** Drop zone + file button. */
export function UploadZone({ onUploaded, folder, multiple = true, compact = false }: { onUploaded: (items: MediaItem[]) => void; folder?: string; multiple?: boolean; compact?: boolean }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<string[]>([]);
  const [over, setOver] = useState(false);

  const send = async (list: FileList | File[] | null) => {
    const files = [...(list ?? [])].filter((f) => f.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|heic)$/i.test(f.name));
    if (!files.length) return;
    setBusy(true);
    setErrors([]);
    const results = await uploadImages(multiple ? files : files.slice(0, 1), folder);
    setBusy(false);
    setErrors(results.filter((r) => !r.ok).map((r) => `${r.name}: ${r.error}`));
    const ok = results.filter((r) => r.ok && r.item).map((r) => r.item as MediaItem);
    if (ok.length) onUploaded(ok);
  };

  return (
    <div>
      <div
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void send(e.dataTransfer.files); }}
        className={`flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed text-center text-sm transition ${compact ? "p-4" : "p-8"} ${over ? "border-brand bg-brand-soft/40" : "border-line bg-surface/50"}`}
      >
        {busy ? (
          <span className="flex items-center gap-2 text-muted"><Spinner /> Uploading and optimising…</span>
        ) : (
          <>
            <Upload className="h-5 w-5 text-muted" />
            <span className="hidden text-muted sm:inline">Drag images here, or</span>
            <button type="button" className="btn" onClick={() => input.current?.click()}>Choose {multiple ? "photos" : "a photo"}</button>
            <span className="text-xs text-muted">JPEG, PNG, WebP, GIF, AVIF · up to 10 MB · converted to WebP, location data removed</span>
          </>
        )}
        <input ref={input} type="file" accept="image/*" multiple={multiple} hidden onChange={(e) => { void send(e.target.files); e.target.value = ""; }} />
      </div>
      {errors.length > 0 && (
        <ul role="alert" className="mt-2 space-y-1 text-xs text-red-700">{errors.map((e) => <li key={e}>{e}</li>)}</ul>
      )}
    </div>
  );
}

/** Modal to choose (or upload) an image from the media library. */
export function MediaPicker({ open, onClose, onSelect, title = "Choose an image" }: { open: boolean; onClose: () => void; onSelect: (m: MediaItem) => void; title?: string }) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");

  const load = useCallback(async (p: number, term: string) => {
    setLoading(true);
    setError("");
    try {
      const r = await listMedia({ page: p, q: term });
      setItems((prev) => (p === 1 ? r.items : [...prev, ...r.items]));
      setTotal(r.total);
      setPage(p);
    } catch {
      setError("Could not load the media library.");
    }
    setLoading(false);
  }, []);

  useEffect(() => {
    if (!open) return;
    const t = setTimeout(() => void load(1, q), q ? 300 : 0);
    return () => clearTimeout(t);
  }, [open, q, load]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  const pick = (m: MediaItem) => {
    onSelect(m);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-end justify-center bg-black/50 sm:items-center sm:p-3" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="flex max-h-[92dvh] w-full max-w-4xl flex-col rounded-t-2xl bg-white pb-[env(safe-area-inset-bottom)] shadow-2xl sm:max-h-[90vh] sm:rounded-xl sm:pb-0" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center justify-between border-b border-line py-2 pl-5 pr-2 sm:py-3 sm:pr-3">
          <h2 className="font-bold">{title}</h2>
          <button type="button" onClick={onClose} className="btn-ghost h-11 w-11 !p-0 sm:h-auto sm:w-auto sm:!px-2 sm:!py-1.5" aria-label="Close"><X className="h-5 w-5" /></button>
        </div>
        <div className="space-y-4 overflow-y-auto overscroll-contain p-4 sm:p-5">
          <UploadZone compact multiple={false} onUploaded={(m) => m[0] && pick(m[0])} />
          <div className="flex flex-wrap gap-2">
            <label className="relative min-w-0 flex-1 sm:min-w-[200px]">
              <span className="sr-only">Search media</span>
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by file name, alt text or caption…" className="input pl-9" />
            </label>
          </div>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          {!loading && items.length === 0 && !error && <p className="py-8 text-center text-sm text-muted">{q ? "No images match." : "The library is empty. Upload the first image above."}</p>}
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-5">
            {items.map((m) => (
              <li key={m.id}>
                <button type="button" onClick={() => pick(m)} className="group block w-full overflow-hidden rounded-lg border border-line text-left focus-visible:ring-2 focus-visible:ring-brand">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={m.url} alt={m.alt_text ?? ""} loading="lazy" className="aspect-[4/3] w-full bg-surface object-cover transition group-hover:opacity-85" />
                  <span className="block truncate px-2 py-1 text-[11px] text-muted">{m.width && m.height ? `${m.width}×${m.height} · ` : ""}{formatBytes(m.size_bytes)}</span>
                </button>
              </li>
            ))}
          </ul>
          {loading && <p className="flex justify-center py-3"><Spinner /></p>}
          {!loading && items.length < total && (
            <div className="text-center"><button type="button" className="btn btn-sm" onClick={() => void load(page + 1, q)}>Load more</button></div>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer text-xs font-semibold text-muted">Use an image address instead</summary>
            <div className="mt-2 flex gap-2">
              <input type="url" inputMode="url" value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="input" />
              <button
                type="button"
                className="btn"
                disabled={!/^https:\/\/\S+$/.test(url)}
                onClick={() => pick({ id: 0, url, path: "", alt_text: null, caption: null, width: null, height: null, size_bytes: 0, folder: "", created_at: "", uploaded_by: null })}
              >
                <ImagePlus className="h-4 w-4" /> Use
              </button>
            </div>
            <p className="hint">Only use images you have the right to publish.</p>
          </details>
        </div>
      </div>
    </div>
  );
}
