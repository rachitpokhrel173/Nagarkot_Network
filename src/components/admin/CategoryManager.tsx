"use client";
import { useState } from "react";
import { ArrowDown, ArrowUp, Pencil, Plus } from "lucide-react";
import { deleteCategory, reorderCategories, saveCategory } from "@/app/admin/_actions/content";
import { categoryPath, slugify } from "@/lib/format";
import { ConfirmButton, Notice, Spinner, Toggle, useAction } from "./ui";

export type CategoryRow = {
  id: number; name: string; name_english: string | null; slug: string | null; description: string | null; image_url: string | null;
  seo_title: string | null; seo_description: string | null; color: string | null; display_order: number; is_active: boolean; show_on_home: boolean; articles: number;
};

const blank = (order: number): Omit<CategoryRow, "id" | "articles"> & { id?: number } => ({
  name: "", name_english: "", slug: "", description: "", image_url: "", seo_title: "", seo_description: "", color: "", display_order: order, is_active: true, show_on_home: true,
});

export function CategoryManager({ rows }: { rows: CategoryRow[] }) {
  const [editing, setEditing] = useState<(Omit<CategoryRow, "id" | "articles"> & { id?: number }) | null>(null);
  const [order, setOrder] = useState(rows.map((r) => r.id));
  const [lastRows, setLastRows] = useState(rows);
  if (rows !== lastRows) {
    setLastRows(rows);
    setOrder(rows.map((r) => r.id));
  }
  const byId = new Map(rows.map((r) => [r.id, r]));
  const orderChanged = order.join() !== rows.map((r) => r.id).join();
  const { pending, result, run } = useAction();

  const move = (i: number, d: -1 | 1) => {
    const n = [...order];
    [n[i], n[i + d]] = [n[i + d], n[i]];
    setOrder(n);
  };

  return (
    <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
      <div className="space-y-3">
        <Notice result={result} />
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" className="btn-primary" onClick={() => setEditing(blank((rows.length + 1) * 10))}><Plus className="h-4 w-4" /> New category</button>
          {orderChanged && (
            <>
              <button type="button" className="btn-brand" disabled={pending} onClick={() => run(() => reorderCategories(order))}>{pending ? <Spinner /> : null} Save order</button>
              <button type="button" className="btn-ghost" onClick={() => setOrder(rows.map((r) => r.id))}>Undo</button>
            </>
          )}
        </div>
        <div className="card overflow-x-auto">
          <table className="table">
            <thead><tr><th className="w-20">Order</th><th>Name</th><th>Address</th><th className="text-right">Articles</th><th>Shown</th><th /></tr></thead>
            <tbody>
              {order.map((id, i) => {
                const c = byId.get(id);
                if (!c) return null;
                return (
                  <tr key={id} className={editing?.id === id ? "bg-brand-soft/40" : undefined}>
                    <td>
                      <div className="flex gap-0.5">
                        <button type="button" className="btn-ghost btn-sm" aria-label="Move up" disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp className="h-3.5 w-3.5" /></button>
                        <button type="button" className="btn-ghost btn-sm" aria-label="Move down" disabled={i === order.length - 1} onClick={() => move(i, 1)}><ArrowDown className="h-3.5 w-3.5" /></button>
                      </div>
                    </td>
                    <td>
                      <div className="flex items-center gap-2">
                        {c.color && <span className="h-3 w-3 rounded-full" style={{ background: c.color }} />}
                        <span className="font-semibold">{c.name}</span>
                      </div>
                      {c.name_english && <span className="text-xs text-muted">{c.name_english}</span>}
                    </td>
                    <td className="font-mono text-xs">{c.slug ? <a href={categoryPath(c.slug)} target="_blank" className="hover:underline">{categoryPath(c.slug)}</a> : <span className="text-red-700">missing slug</span>}</td>
                    <td className="text-right tabular-nums">{c.articles}</td>
                    <td className="text-xs">
                      {c.is_active ? "Menu" : <span className="text-muted">Hidden</span>}
                      {c.is_active && c.show_on_home ? " · Home" : ""}
                    </td>
                    <td><button type="button" className="btn-ghost btn-sm" onClick={() => setEditing({ ...c })}><Pencil className="h-4 w-4" /> Edit</button></td>
                  </tr>
                );
              })}
              {rows.length === 0 && <tr><td colSpan={6} className="!py-10 text-center text-muted">No categories yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </div>
      {editing && <CategoryForm key={editing.id ?? "new"} initial={editing} rows={rows} onDone={() => setEditing(null)} />}
    </div>
  );
}

function CategoryForm({ initial, rows, onDone }: { initial: Omit<CategoryRow, "id" | "articles"> & { id?: number }; rows: CategoryRow[]; onDone: () => void }) {
  const [c, setC] = useState(initial);
  const [moveTo, setMoveTo] = useState<number | "">("");
  const { pending, result, run } = useAction();
  const del = useAction();
  const current = rows.find((r) => r.id === c.id);
  const set = <K extends keyof typeof c>(k: K, v: (typeof c)[K]) => setC((x) => ({ ...x, [k]: v }));
  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    run(
      () =>
        saveCategory({
          id: c.id, name: c.name, name_english: c.name_english ?? "", slug: c.slug || slugify(c.name_english || c.name).replace(/[^a-z0-9-]/g, ""),
          description: c.description ?? "", image_url: c.image_url ?? "", seo_title: c.seo_title ?? "", seo_description: c.seo_description ?? "",
          color: c.color ?? "", display_order: c.display_order, is_active: c.is_active, show_on_home: c.show_on_home,
        }),
      { onOk: () => !c.id && onDone() },
    );
  };
  return (
    <form onSubmit={submit} className="card h-fit space-y-4 p-5 xl:sticky xl:top-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{c.id ? `Edit “${initial.name}”` : "New category"}</h2>
        <button type="button" className="btn-ghost btn-sm" onClick={onDone}>Close</button>
      </div>
      <Notice result={result} />
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Name (Nepali) *</span><input required value={c.name} onChange={(e) => set("name", e.target.value)} className="input" maxLength={80} /></label>
        <label className="block"><span className="label">Name (English)</span><input value={c.name_english ?? ""} onChange={(e) => set("name_english", e.target.value)} className="input" maxLength={80} /></label>
      </div>
      <label className="block">
        <span className="label">Address (slug) *</span>
        <input value={c.slug ?? ""} onChange={(e) => set("slug", e.target.value.toLowerCase())} placeholder={slugify(c.name_english || "").replace(/[^a-z0-9-]/g, "") || "e.g. politics"} className="input font-mono text-sm" maxLength={60} />
        <span className="hint">English letters, digits and dashes. Changing it changes the category&apos;s web address.</span>
      </label>
      <label className="block"><span className="label">Description</span><textarea rows={2} value={c.description ?? ""} onChange={(e) => set("description", e.target.value)} className="input" maxLength={500} /></label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block"><span className="label">Accent colour</span>
          <span className="flex gap-2"><input type="color" value={c.color || "#c8102e"} onChange={(e) => set("color", e.target.value)} className="h-10 w-12 rounded border border-line" aria-label="Pick colour" /><input value={c.color ?? ""} onChange={(e) => set("color", e.target.value)} placeholder="#c8102e" className="input font-mono text-sm" /></span>
        </label>
        <label className="block"><span className="label">Order</span><input type="number" min={0} max={9999} value={c.display_order} onChange={(e) => set("display_order", Number(e.target.value))} className="input" /></label>
      </div>
      <Toggle label="Show in menu and on the site" checked={c.is_active} onChange={(v) => set("is_active", v)} />
      <Toggle label="Show a section on the homepage" checked={c.show_on_home} onChange={(v) => set("show_on_home", v)} disabled={!c.is_active} />
      <details>
        <summary className="cursor-pointer text-sm font-semibold">SEO</summary>
        <div className="mt-3 space-y-3">
          <label className="block"><span className="label">SEO title</span><input value={c.seo_title ?? ""} onChange={(e) => set("seo_title", e.target.value)} className="input" maxLength={120} /></label>
          <label className="block"><span className="label">Meta description</span><textarea rows={2} value={c.seo_description ?? ""} onChange={(e) => set("seo_description", e.target.value)} className="input" maxLength={320} /></label>
        </div>
      </details>
      <button className="btn-primary w-full" disabled={pending}>{pending ? <Spinner /> : null} Save category</button>

      {current && (
        <div className="space-y-2 border-t border-line pt-4">
          <h3 className="text-sm font-bold text-red-800">Delete category</h3>
          <Notice result={del.result} />
          {current.articles > 0 && (
            <label className="block">
              <span className="label">{current.articles} articles use it. Move them to:</span>
              <select value={moveTo} onChange={(e) => setMoveTo(e.target.value ? Number(e.target.value) : "")} className="input">
                <option value="">Choose a category…</option>
                {rows.filter((r) => r.id !== current.id).map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <ConfirmButton
            disabled={del.pending || (current.articles > 0 && !moveTo)}
            question={current.articles ? `Move ${current.articles} articles and delete?` : "Delete this category?"}
            onConfirm={() => del.run(() => deleteCategory(current.id, moveTo || null), { onOk: onDone })}
          >
            Delete category…
          </ConfirmButton>
          <p className="hint">Tip: to hide a category without touching its articles, turn off “Show in menu” instead.</p>
        </div>
      )}
    </form>
  );
}
