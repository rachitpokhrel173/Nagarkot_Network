"use client";
import { useState } from "react";
import { ImagePlus, Plus } from "lucide-react";
import { deleteAd, saveAd, setAdActive } from "@/app/admin/_actions/content";
import { AD_PLACEMENTS, AD_PLACEMENT_LABEL, type AdPlacement } from "@/lib/types";
import { MediaPicker } from "./MediaPicker";
import { ConfirmButton, Notice, Spinner, Toggle, useAction } from "./ui";

export type AdRow = {
  id: number; title: string; placement: AdPlacement; image_url: string; link_url: string | null; alt_text: string | null; is_active: boolean;
  starts_at: string | null; ends_at: string | null; sort_order: number; impressions: number; clicks: number;
};
type Draft = Omit<AdRow, "id" | "impressions" | "clicks"> & { id?: number };

const SIZE_HINT: Record<AdPlacement, string> = {
  header: "728×90 (shown beside the logo on desktop)",
  home_banner: "1200×150 or 970×250",
  sidebar: "300×250 or 300×600",
  category: "1200×150",
  in_article: "728×90 or 600×300",
  footer: "1200×150",
};

const toLocal = (iso: string | null) => {
  if (!iso) return "";
  const d = new Date(new Date(iso).getTime() + 345 * 60_000); // to Nepal time
  return d.toISOString().slice(0, 16);
};
const fromLocal = (v: string) => (v ? new Date(`${v}:00+05:45`).toISOString() : null);

export function AdManager({ rows, now }: { rows: AdRow[]; now: number }) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const { pending, result, run } = useAction();
  const state = (a: AdRow) =>
    !a.is_active ? ["Off", "bg-slate-100 text-slate-600"]
    : a.starts_at && new Date(a.starts_at).getTime() > now ? ["Scheduled", "bg-amber-100 text-amber-800"]
    : a.ends_at && new Date(a.ends_at).getTime() <= now ? ["Ended", "bg-slate-100 text-slate-600"]
    : ["Running", "bg-emerald-100 text-emerald-800"];

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-3">
        <Notice result={result} />
        <button type="button" className="btn-primary" onClick={() => setEditing({ title: "", placement: "sidebar", image_url: "", link_url: "", alt_text: "", is_active: true, starts_at: null, ends_at: null, sort_order: 0 })}>
          <Plus className="h-4 w-4" /> New advertisement
        </button>
        <div className="card overflow-x-auto">
          <table className="table min-w-[640px]">
            <thead><tr><th>Ad</th><th>Position</th><th>Status</th><th className="text-right">Views</th><th className="text-right">Clicks</th><th className="text-right">CTR</th><th /></tr></thead>
            <tbody>
              {rows.length === 0 && <tr><td colSpan={7} className="!py-10 text-center text-muted">No advertisements yet.</td></tr>}
              {rows.map((a) => {
                const [label, cls] = state(a);
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={a.image_url} alt="" className="h-10 w-20 rounded object-contain bg-surface" />
                        <span className="font-semibold">{a.title}</span>
                      </div>
                    </td>
                    <td className="text-xs">{AD_PLACEMENT_LABEL[a.placement]}</td>
                    <td><span className={`badge ${cls}`}>{label}</span></td>
                    <td className="text-right tabular-nums">{a.impressions.toLocaleString("en-IN")}</td>
                    <td className="text-right tabular-nums">{a.clicks.toLocaleString("en-IN")}</td>
                    <td className="text-right tabular-nums">{a.impressions ? `${((a.clicks / a.impressions) * 100).toFixed(2)}%` : "—"}</td>
                    <td className="whitespace-nowrap text-right">
                      <button type="button" className="btn-ghost btn-sm" disabled={pending} onClick={() => run(() => setAdActive(a.id, !a.is_active))}>{a.is_active ? "Turn off" : "Turn on"}</button>
                      <button type="button" className="btn-ghost btn-sm" onClick={() => setEditing({ ...a })}>Edit</button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-muted">Views are counted when at least half of the ad is on screen, once per page view. Clicks go through a counting redirect.</p>
      </div>
      {editing && <AdForm key={editing.id ?? "new"} initial={editing} onDone={() => setEditing(null)} />}
    </div>
  );
}

function AdForm({ initial, onDone }: { initial: Draft; onDone: () => void }) {
  const [a, setA] = useState(initial);
  const [picker, setPicker] = useState(false);
  const { pending, result, run } = useAction();
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setA((x) => ({ ...x, [k]: v }));
  return (
    <form
      className="card h-fit space-y-4 p-5 xl:sticky xl:top-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(() => saveAd({ ...a, link_url: a.link_url ?? "", alt_text: a.alt_text ?? "" }), { onOk: onDone });
      }}
    >
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{a.id ? "Edit advertisement" : "New advertisement"}</h2>
        <button type="button" className="btn-ghost btn-sm" onClick={onDone}>Close</button>
      </div>
      <Notice result={result} />
      <label className="block"><span className="label">Name (internal) *</span><input required value={a.title} onChange={(e) => set("title", e.target.value)} className="input" maxLength={120} placeholder="e.g. ABC Bank – Dashain 2083" /></label>
      <label className="block">
        <span className="label">Position *</span>
        <select value={a.placement} onChange={(e) => set("placement", e.target.value as AdPlacement)} className="input">
          {AD_PLACEMENTS.map((p) => <option key={p} value={p}>{AD_PLACEMENT_LABEL[p]}</option>)}
        </select>
        <span className="hint">Recommended size: {SIZE_HINT[a.placement]}</span>
      </label>
      <div>
        <span className="label">Banner image *</span>
        {a.image_url ? (
          <div className="space-y-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={a.image_url} alt="" className="max-h-40 w-full rounded bg-surface object-contain" />
            <button type="button" className="btn btn-sm" onClick={() => setPicker(true)}>Replace image</button>
          </div>
        ) : (
          <button type="button" className="btn w-full" onClick={() => setPicker(true)}><ImagePlus className="h-4 w-4" /> Choose image</button>
        )}
      </div>
      <label className="block"><span className="label">Link (https://)</span><input value={a.link_url ?? ""} onChange={(e) => set("link_url", e.target.value)} className="input" placeholder="https://advertiser.com" /></label>
      <label className="block"><span className="label">Alt text</span><input value={a.alt_text ?? ""} onChange={(e) => set("alt_text", e.target.value)} className="input" maxLength={200} placeholder="Advertiser name and offer" /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Starts (Nepal time)</span><input type="datetime-local" value={toLocal(a.starts_at)} onChange={(e) => set("starts_at", fromLocal(e.target.value))} className="input" /></label>
        <label className="block"><span className="label">Ends</span><input type="datetime-local" value={toLocal(a.ends_at)} onChange={(e) => set("ends_at", fromLocal(e.target.value))} className="input" /></label>
      </div>
      <label className="block"><span className="label">Order within position</span><input type="number" min={0} max={9999} value={a.sort_order} onChange={(e) => set("sort_order", Number(e.target.value))} className="input" /></label>
      <Toggle label="Active" checked={a.is_active} onChange={(v) => set("is_active", v)} />
      <button className="btn-primary w-full" disabled={pending || !a.image_url}>{pending ? <Spinner /> : null} Save advertisement</button>
      {a.id && (
        <div className="border-t border-line pt-3">
          <ConfirmButton question="Delete this ad and its statistics?" onConfirm={() => a.id && run(() => deleteAd(a.id!), { onOk: onDone })}>Delete advertisement…</ConfirmButton>
        </div>
      )}
      <MediaPicker open={picker} onClose={() => setPicker(false)} title="Ad banner" onSelect={(m) => { set("image_url", m.url); if (!a.alt_text && m.alt_text) set("alt_text", m.alt_text); }} />
    </form>
  );
}
